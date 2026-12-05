import json
import shutil
from datetime import date
from pathlib import Path


def extract_models(data):
    """استخراج قائمة الموديلات سواء كان الملف مصفوفة مباشرة أو كائناً يحتوي على models"""
    if isinstance(data, list):
        return data
    if isinstance(data, dict) and isinstance(data.get("models"), list):
        return data["models"]
    raise ValueError(
        "صيغة ملف JSON غير مدعومة. يجب أن يكون مصفوفة أو كائناً يحتوي على مفتاح 'models'."
    )


def clean_list(items):
    """تنظيف المصفوفة من القيم الفارغة والتكرار مع الحفاظ على الترتيب"""
    if not isinstance(items, list):
        return []
    seen = set()
    cleaned = []
    for item in items:
        val = str(item).strip().upper()
        if val and val not in seen:
            seen.add(val)
            cleaned.append(val)
    return sorted(cleaned)


def normalize_model_name(name):
    """توحيد اسم الموديل للمقارنة الدقيقة ومنع التكرار بسبب المسافات أو حالة الأحرف"""
    return " ".join(str(name).strip().lower().split())


def merge_catalogs(base_file, new_file, output_file):
    base_path = Path(base_file)
    new_path = Path(new_file)
    out_path = Path(output_file)

    if not new_path.exists():
        print(f"❌ الملف الجديد غير موجود: {new_path}")
        return

    # إنشاء نسخة احتياطية من الملف الأساسي إذا كان موجوداً
    base_models = []
    current_version = "1.0.0"
    if base_path.exists():
        backup_path = base_path.with_name(f"{base_path.stem}.backup.json")
        shutil.copy2(base_path, backup_path)
        print(f"🛡️ تم حفظ نسخة احتياطية في: {backup_path.name}")

        with open(base_path, "r", encoding="utf-8") as f:
            base_data = json.load(f)
            base_models = extract_models(base_data)
            if isinstance(base_data, dict) and "version" in base_data:
                current_version = base_data["version"]

    with open(new_path, "r", encoding="utf-8") as f:
        new_data = json.load(f)
        new_models = extract_models(new_data)

    merged_map = {}

    # معالجة القائمة الأساسية ثم القائمة الجديدة
    for entry in base_models + new_models:
        raw_name = str(entry.get("model", "")).strip()
        if not raw_name:
            continue

        key = normalize_model_name(raw_name)

        if key not in merged_map:
            merged_map[key] = {
                "model": raw_name,
                "model_number": clean_list(entry.get("model_number", [])),
                "tac_prefixes": clean_list(entry.get("tac_prefixes", [])),
                "release_year": str(entry.get("release_year", "")).strip(),
                "os": str(entry.get("os", "")).strip(),
                "chip": str(entry.get("chip", "")).strip(),
                "basic_info": str(entry.get("basic_info", "")).strip(),
            }
        else:
            existing = merged_map[key]
            # دمج أرقام الطراز وبادئات TAC بدون تكرار
            existing["model_number"] = clean_list(
                existing["model_number"] + entry.get("model_number", [])
            )
            existing["tac_prefixes"] = clean_list(
                existing["tac_prefixes"] + entry.get("tac_prefixes", [])
            )

            # تحديث الحقول النصية إذا كانت القيمة الجديدة غير فارغة وأغنى بالمعلومات
            for field in ["release_year", "os", "chip"]:
                new_val = str(entry.get(field, "")).strip()
                if new_val and len(new_val) >= len(existing[field]):
                    existing[field] = new_val

            new_info = str(entry.get("basic_info", "")).strip()
            if len(new_info) > len(existing["basic_info"]):
                existing["basic_info"] = new_info

    # ترتيب الموديلات تنازلياً حسب سنة الإصدار ثم الاسم
    final_models = sorted(
        merged_map.values(),
        key=lambda x: (x["release_year"], x["model"]),
        reverse=True,
    )

    # ترقية رقم الإصدار الفرعي تلقائياً (مثلاً 1.1.0 -> 1.2.0)
    try:
        parts = [int(p) for p in current_version.split(".")]
        parts[1] += 1
        next_version = ".".join(map(str, parts))
    except Exception:
        next_version = "1.1.0"

    result = {
        "version": next_version,
        "updated_at": date.today().isoformat(),
        "models": final_models,
    }

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)

    print(f"✅ تم الدمج والتنظيف بنجاح!")
    print(f"📊 إجمالي الموديلات الفريدة: {len(final_models)}")
    print(f"📄 الملف الناتج: {out_path.name} (الإصدار {next_version})")


if __name__ == "__main__":
    # عدّل أسماء الملفات هنا حسب حاجتك
    merge_catalogs(
        base_file="iphone-models.json",  # الملف الحالي في موقعك
        new_file="new-models.json",  # الملف الجديد الذي تريد دمجه
        output_file="iphone-models.json",  # الملف النهائي المحدّث
    )
