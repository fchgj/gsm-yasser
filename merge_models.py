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


def clean_upper_list(items):
    """تنظيف المصفوفة من القيم الفارغة والتكرار مع الترتيب"""
    if not isinstance(items, list):
        return []
    seen = set()
    cleaned = []
    for item in items:
        val = str(item or "").strip().upper()
        if val and val not in seen:
            seen.add(val)
            cleaned.append(val)
    return sorted(cleaned)


def clean_tac_list(items):
    """تنظيف بادئات TAC لتحتوي على أرقام فقط دون تكرار"""
    if not isinstance(items, list):
        return []
    seen = set()
    cleaned = []
    for item in items:
        digits = "".join(ch for ch in str(item or "") if ch.isdigit())
        if digits and digits not in seen:
            seen.add(digits)
            cleaned.append(digits)
    return sorted(cleaned)


def normalize_model_name(name):
    """توحيد اسم الموديل للمقارنة الدقيقة ومنع التكرار بسبب المسافات أو حالة الأحرف"""
    return " ".join(str(name or "").strip().lower().split())


def release_sort_key(entry):
    """ترتيب تنازلي حسب سنة الإصدار ثم تصاعدي حسب اسم الطراز"""
    year_str = str(entry.get("release_year", "") or "").strip()
    year_digits = "".join(ch for ch in year_str if ch.isdigit())
    year_num = int(year_digits[:4]) if len(year_digits) >= 4 else 0
    return (-year_num, normalize_model_name(entry.get("model", "")))


def bump_minor_version(current_version):
    """ترقية رقم الإصدار الفرعي تلقائياً (مثلاً 1.1.0 -> 1.2.0)"""
    try:
        parts = [int(p) for p in str(current_version or "1.0.0").strip().split(".")]
        while len(parts) < 3:
            parts.append(0)
        parts[1] += 1
        return ".".join(str(p) for p in parts[:3])
    except Exception:
        return "1.1.0"


def merge_catalogs(base_file, new_file, output_file):
    base_path = Path(base_file)
    new_path = Path(new_file)
    out_path = Path(output_file)

    if not new_path.exists():
        print(f"❌ الملف الجديد غير موجود: {new_path}")
        return

    base_models = []
    current_version = "1.0.0"

    if base_path.exists():
        backup_path = base_path.with_name(f"{base_path.stem}.backup.json")
        shutil.copy2(base_path, backup_path)
        print(f"🛡️ تم حفظ نسخة احتياطية في: {backup_path.name}")

        with open(base_path, "r", encoding="utf-8") as f:
            base_data = json.load(f)
        base_models = extract_models(base_data)
        if isinstance(base_data, dict) and base_data.get("version"):
            current_version = str(base_data["version"]).strip()

    with open(new_path, "r", encoding="utf-8") as f:
        new_data = json.load(f)
    new_models = extract_models(new_data)

    merged_map = {}

    for entry in base_models + new_models:
        if not isinstance(entry, dict):
            continue

        raw_name = str(entry.get("model", "") or "").strip()
        if not raw_name:
            continue

        key = normalize_model_name(raw_name)
        model_nums = clean_upper_list(entry.get("model_number", []))
        tac_prefixes = clean_tac_list(entry.get("tac_prefixes", []))
        release_year = str(entry.get("release_year", "") or "").strip()
        os_val = str(entry.get("os", "") or "").strip()
        chip_val = str(entry.get("chip", "") or "").strip()
        basic_info = str(entry.get("basic_info", "") or "").strip()
        has_tac = bool(tac_prefixes) or bool(entry.get("tac_verified") is True)

        if key not in merged_map:
            merged_map[key] = {
                "model": raw_name,
                "model_number": model_nums,
                "tac_verified": has_tac,
                "tac_prefixes": tac_prefixes,
                "release_year": release_year,
                "os": os_val,
                "chip": chip_val,
                "basic_info": basic_info,
            }
        else:
            existing = merged_map[key]
            existing["model_number"] = clean_upper_list(
                existing["model_number"] + model_nums
            )
            existing["tac_prefixes"] = clean_tac_list(
                existing["tac_prefixes"] + tac_prefixes
            )
            existing["tac_verified"] = bool(existing["tac_prefixes"]) or (
                existing.get("tac_verified") is True or has_tac
            )

            for field, incoming in (
                ("release_year", release_year),
                ("os", os_val),
                ("chip", chip_val),
            ):
                if incoming and len(incoming) >= len(existing[field]):
                    existing[field] = incoming

            if len(basic_info) > len(existing["basic_info"]):
                existing["basic_info"] = basic_info

    final_models = sorted(merged_map.values(), key=release_sort_key)
    next_version = bump_minor_version(current_version)

    result = {
        "version": next_version,
        "updated_at": date.today().isoformat(),
        "models": final_models,
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = out_path.with_name(f".{out_path.name}.tmp")
    with open(temp_path, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    temp_path.replace(out_path)

    print("✅ تم الدمج والتنظيف بنجاح!")
    print(f"📊 إجمالي الموديلات الفريدة: {len(final_models)}")
    print(f"📄 الملف الناتج: {out_path.name} (الإصدار {next_version})")


if __name__ == "__main__":
    merge_catalogs(
        base_file="iphone-models.json",
        new_file="new-models.json",
        output_file="iphone-models.json",
    )
