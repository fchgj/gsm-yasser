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
      const localMatch = await resolveLocalDevice(rawValue);

      if (info.kind === "imei15" && info.luhnOk && ENABLE_REMOTE_WORKER) {
        const remoteData = await fetchRemoteWorkerCheck(info.value);
        const mergedData = remoteData
          ? { ...(localMatch || {}), ...remoteData, imei: remoteData.imei || info.value }
          : localMatch;

        if (mergedData) {
          await displayFreeCheckResult(mergedData);
          lastFinishedValue = info.value;
          finishAutoCheckHint("found", i18nText(lang, "doneOk"));
          if (source === "manual") {
            notifyFreeCheckMessage(i18nText(lang, "doneOk"), "ok");
          }
          return;
        }
      }

      if (localMatch) {
        await displayFreeCheckResult(localMatch);
        lastFinishedValue = info.value;
        finishAutoCheckHint("found", i18nText(lang, "foundLocal"));
        if (source === "manual") {
          notifyFreeCheckMessage(i18nText(lang, "doneOk"), "ok");
        }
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
