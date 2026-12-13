$workerUrl = "https://YOUR_AI_WORKER_URL"
$appPath = ".\app.js"
$marker = "/* GSM_YASSER_AI_WIDGET_V1 */"

$snippet = @'
/* GSM_YASSER_AI_WIDGET_V1 */
(function () {
  if (window.__gsmYasserAiInitialized) return;
  window.__gsmYasserAiInitialized = true;

  function initWidget() {
    const WORKER_URL = "__WORKER_URL__";
    const logEl = document.getElementById("gsm-ai-log");
    const inputEl = document.getElementById("gsm-ai-input");
    const sendBtn = document.getElementById("gsm-ai-send");
    const clearBtn = document.getElementById("gsm-ai-clear");

    if (!logEl || !inputEl || !sendBtn || !WORKER_URL) return;
    if (sendBtn.dataset.gsmAiBound === "1") return;
    sendBtn.dataset.gsmAiBound = "1";

    const history = [];

    function appendLine(roleLabel, text) {
      const div = document.createElement("div");
      div.style.marginBottom = "8px";
      div.textContent = `${roleLabel}: ${text}`;
      logEl.appendChild(div);
      logEl.scrollTop = logEl.scrollHeight;
      return div;
    }

    async function sendMessage() {
      const msg = inputEl.value.trim();
      if (!msg) return;

      inputEl.value = "";
      sendBtn.disabled = true;
      appendLine("أنت", msg);
      const typingNode = appendLine("المساعد", "جاري التفكير...");

      try {
        const res = await fetch(WORKER_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: msg,
            lang: document.documentElement.lang || "ar",
            history,
          }),
        });

        const data = await res.json();
        typingNode.remove();

        if (data.ok && data.reply) {
          appendLine("المساعد", data.reply);
          history.push({ role: "user", text: msg });
          history.push({ role: "assistant", text: data.reply });
          if (history.length > 10) {
            history.splice(0, history.length - 10);
          }
        } else {
          appendLine("تنبيه", data.error || "تعذر الحصول على رد حالياً.");
        }
      } catch (err) {
        typingNode.remove();
        appendLine("تنبيه", "حدث خطأ في الاتصال بالخادم.");
      } finally {
        sendBtn.disabled = false;
        inputEl.focus();
      }
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        history.length = 0;
        logEl.innerHTML = "";
      });
    }

    sendBtn.addEventListener("click", sendMessage);
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendMessage();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWidget);
  } else {
    initWidget();
  }
})();
'@.Replace("__WORKER_URL__", $workerUrl)

$existing = if (Test-Path $appPath) { Get-Content $appPath -Raw -Encoding utf8 } else { "" }

if ($existing -notlike "*$marker*") {
  $updated = ($existing.TrimEnd() + "`r`n`r`n" + $snippet).TrimStart()
  Set-Content -Path $appPath -Value $updated -Encoding utf8
  Write-Host "Merged without duplication."
} else {
  Write-Host "Already merged; skipped to prevent duplication."
}
