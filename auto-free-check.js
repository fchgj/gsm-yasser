const INVALID_REMOTE_VALUES = new Set(["", "-", "—", "n/a", "na", "null", "undefined", "none", "unknown"]);

  function isMeaningfulValue(val) {
    if (val === undefined || val === null) return false;
    const str = String(val).trim();
    if (!str) return false;
    return !INVALID_REMOTE_VALUES.has(str.toLowerCase());
  }

  async function presentFoundResult(resultData, imeiValue, lang, source) {
    const cleanValue = String(imeiValue || "").trim();
    await displayFreeCheckResult(resultData);
    lastFinishedValue = cleanValue;
    if (typeof window.lastVerifiedOrSubmittedImei !== "undefined") {
      window.lastVerifiedOrSubmittedImei = cleanValue;
    }
    finishAutoCheckHint("found", i18nText(lang, "doneOk"));
    if (source === "manual") {
      notifyFreeCheckMessage(i18nText(lang, "doneOk"), "ok");
    }
  }

  function mergeDeviceData(localMatch, remoteData, fallbackImei) {
    const hasLocal = localMatch && typeof localMatch === "object";
    const hasRemote = remoteData && typeof remoteData === "object";

    if (!hasLocal && !hasRemote) {
      return null;
    }

    const merged = hasLocal ? { ...localMatch } : {};

    if (hasRemote) {
      for (const [key, val] of Object.entries(remoteData)) {
        if (isMeaningfulValue(val)) {
          merged[key] = typeof val === "string" ? val.trim() : val;
        }
      }
    }

    const resolvedImei = isMeaningfulValue(merged.imei)
      ? String(merged.imei).trim()
      : (isMeaningfulValue(fallbackImei) ? String(fallbackImei).trim() : "");

    if (resolvedImei) {
      merged.imei = resolvedImei;
    }

    return Object.keys(merged).length ? merged : null;
  }

  async function runFreeCheck(source = "manual") {
    if (isCheckingNow) return;
    isCheckingNow = true;

    const lang = getLang();
    const input = document.getElementById("imeiInput") || document.getElementById("imei-input");
    const rawValue = input ? String(input.value || "").trim() : "";
    const info = analyzeInputValue(rawValue) || { kind: "empty", value: "", luhnOk: false };
    const normalizedQuery = String(info.value || rawValue).trim();

    syncWhatsAppLinksWithQuery(normalizedQuery);

    if (info.kind === "empty" || !normalizedQuery) {
      if (source === "manual") {
        notifyFreeCheckMessage(i18nText(lang, "enterQuery"), "warn");
      }
      isCheckingNow = false;
      return;
    }

    if (source === "auto" && lastFinishedValue && normalizedQuery === lastFinishedValue) {
      isCheckingNow = false;
      return;
    }

    try {
      const localMatchPromise = resolveLocalDevice(rawValue).catch(() => null);

      if (info.kind === "imei15" && info.luhnOk && ENABLE_REMOTE_WORKER) {
        let remoteData = null;
        try {
          remoteData = await fetchRemoteWorkerCheck(info.value);
        } catch (remoteErr) {
          console.warn("Remote worker check fallback to local:", remoteErr);
        }

        const localMatch = await localMatchPromise;
        const mergedData = mergeDeviceData(localMatch, remoteData, info.value);

        if (mergedData) {
          await presentFoundResult(mergedData, info.value, lang, source);
          return;
        }
      }

      const localMatch = await localMatchPromise;
      if (localMatch) {
        await presentFoundResult(localMatch, normalizedQuery, lang, source);
        return;
      }

      showFriendlyNoLocalMatch(rawValue);
      lastFinishedValue = normalizedQuery;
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
