async function presentFoundResult(resultData, imeiValue, lang, source) {
    await displayFreeCheckResult(resultData);
    lastFinishedValue = imeiValue;
    finishAutoCheckHint("found", i18nText(lang, "doneOk"));
    if (source === "manual") {
      notifyFreeCheckMessage(i18nText(lang, "doneOk"), "ok");
    }
  }

  function mergeDeviceData(localMatch, remoteData, fallbackImei) {
    const base = localMatch ? { ...localMatch } : {};
    if (!remoteData || typeof remoteData !== "object") {
      return Object.keys(base).length ? { ...base, imei: base.imei || fallbackImei } : null;
    }

    const merged = { ...base };
    for (const [key, val] of Object.entries(remoteData)) {
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        merged[key] = val;
      }
    }
    merged.imei = merged.imei || fallbackImei;
    return merged;
  }

  async function runFreeCheck(source = "manual") {
    if (isCheckingNow) return;
    isCheckingNow = true;

    const lang = getLang();
    const input = document.getElementById("imeiInput") || document.getElementById("imei-input");
    const rawValue = input ? input.value : "";
    const info = analyzeInputValue(rawValue);

    syncWhatsAppLinksWithQuery(info.value || rawValue);

    if (info.kind === "empty") {
      if (source === "manual") {
        notifyFreeCheckMessage(i18nText(lang, "enterQuery"), "warn");
      }
      isCheckingNow = false;
      return;
    }

    try {
      if (info.kind === "imei15" && info.luhnOk && ENABLE_REMOTE_WORKER) {
        const remoteData = await fetchRemoteWorkerCheck(info.value);
        if (remoteData) {
          const localMatch = await resolveLocalDevice(rawValue).catch(() => null);
          const mergedData = mergeDeviceData(localMatch, remoteData, info.value);
          if (mergedData) {
            await presentFoundResult(mergedData, info.value, lang, source);
            return;
          }
        }
      }

      const localMatch = await resolveLocalDevice(rawValue);
      if (localMatch) {
        await presentFoundResult(localMatch, info.value || rawValue, lang, source);
        return;
      }

      showFriendlyNoLocalMatch(rawValue);
      lastFinishedValue = info.value;
      finishAutoCheckHint("not_found", i18nText(lang, "noLocalWa"));
    } catch (_) {
      finishAutoCheckHint("error", i18nText(lang, "checkErr"));
      if (source === "manual") {
        notifyFreeCheckMessage(i18nText(lang, "checkErr"), "err");
      }
    } finally {
      isCheckingNow = false;
    }
  }
