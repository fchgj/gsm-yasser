import hashlib
import html
import json
import os
import re
from pathlib import Path
import feedparser

# الموقعان المصدران (يمكنك استبدال أو إضافة خلاصات RSS أخرى حسب الحاجة)
SOURCES = [
    {
        "name": "آي-فون إسلام",
        "url": "https://iphoneislam.com/feed/",
    },
    {
        "name": "أخبار أبل وآيفون",
        "url": "https://news.google.com/rss/search?q=iPhone+OR+Apple&hl=ar&gl=DZ&ceid=DZ:ar",
    },
]

QA_FILE = "qa_100.json"
HISTORY_FILE = "processed_articles.json"
MAX_QUESTIONS = 100


def load_json(path, default):
    p = Path(path)
    if not p.exists():
        return default
    try:
        with p.open("r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, type(default)) else default
    except Exception:
        return default


def save_json(path, data):
    p = Path(path)
    if p.parent and str(p.parent) != ".":
        p.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = p.with_name(f".{p.name}.tmp")
    with tmp_path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, p)


def make_id(text: str) -> str:
    return hashlib.sha256(str(text or "").strip().encode("utf-8")).hexdigest()[:12]


def clean_html(raw: str) -> str:
    text = html.unescape(str(raw or ""))
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def sanitize_url(url: str) -> str:
    cleaned = str(url or "").strip()
    if cleaned.startswith("https://") or cleaned.startswith("http://"):
        return cleaned
    return ""


def build_qa_from_entry(title: str, summary: str, link: str, source_name: str):
    clean_title = clean_html(title)
    clean_summary = clean_html(summary)
    safe_source_name = clean_html(source_name) or "مصدر الأخبار"
    safe_link = sanitize_url(link)

    if not clean_title:
        return []

    answer_text = (
        clean_summary
        if clean_summary
        else f"مقال جديد من {safe_source_name} بعنوان: {clean_title}."
    )
    if len(answer_text) > 360:
        trimmed = answer_text[:357].rsplit(" ", 1)[0].strip()
        answer_text = (trimmed or answer_text[:357].strip()) + "..."

    question_1 = f"ما الجديد حول: {clean_title}؟"
    question_2 = f"ملخص خبر ({safe_source_name}): {clean_title}"

    return [
        {
            "id": make_id(question_1),
            "question": question_1,
            "answer": answer_text,
            "source": safe_link,
            "source_name": safe_source_name,
        },
        {
            "id": make_id(question_2),
            "question": question_2,
            "answer": answer_text,
            "source": safe_link,
            "source_name": safe_source_name,
        },
    ]


def main():
    existing_qa = load_json(QA_FILE, [])
    processed = set(load_json(HISTORY_FILE, []))
    seen_q_ids = {item.get("id") for item in existing_qa if isinstance(item, dict) and item.get("id")}
    new_qa = []

    for src in SOURCES:
        src_url = sanitize_url(src.get("url", ""))
        src_name = str(src.get("name", "") or "").strip()
        if not src_url:
            continue

        try:
            feed = feedparser.parse(src_url)
        except Exception as exc:
            print(f"⚠️ تعذر جلب الخلاصة من ({src_name}): {exc}")
            continue

        entries = getattr(feed, "entries", None) or []
        if getattr(feed, "bozo", 0) and not entries:
            print(f"⚠️ تنبيه أثناء قراءة الخلاصة ({src_name}) بدون عناصر صالحة.")
            continue

        for entry in entries[:10]:
            link = sanitize_url(entry.get("link") or "")
            title = str(entry.get("title") or "").strip()
            summary = str(entry.get("summary") or entry.get("description") or "").strip()
            art_id = make_id(link or title)

            if not title or art_id in processed:
                continue

            generated = build_qa_from_entry(title, summary, link, src_name)
            for qa in generated:
                if qa["id"] not in seen_q_ids:
                    seen_q_ids.add(qa["id"])
                    new_qa.append(qa)

            processed.add(art_id)

    updated_qa = (new_qa + existing_qa)[:MAX_QUESTIONS]
    save_json(QA_FILE, updated_qa)
    save_json(HISTORY_FILE, list(processed)[-600:])
    print(f"تم الجلب والتحديث. إجمالي الأسئلة في {QA_FILE}: {len(updated_qa)}")


if __name__ == "__main__":
    main()
