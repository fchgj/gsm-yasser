<?php
session_start();

// إعدادات الفحص المجاني لمنصة gsm-Yasser (منصة استعلام مستقلة)
$config = [
    'whatsapp_number'     => '213657241710',
    'api_enabled'         => false, // اجعلها true عند ربط مزود الفحص الخارجي لاحقاً
    'api_url'             => 'https://api.example.com/basic-lookup',
    'api_key'             => 'YOUR_API_KEY',
    'api_timeout'         => 12,

    // تقييد الفحص المجاني على موديلات/بادئات TAC محددة فقط (أول 8 أرقام من IMEI)
    'allowed_models_only' => true,
    'allowed_tac'         => [
        '49015420' => ['brand' => 'Nokia', 'model' => 'N95 (مثال)'],
        // أضف بادئات TAC للموديلات المسموحة هنا:
        // '35201110' => ['brand' => 'Apple', 'model' => 'iPhone 13'],
        // '35481209' => ['brand' => 'Samsung', 'model' => 'Galaxy A54'],
    ],

    'rate_limit'          => [
        'window_seconds' => 600,
        'max_requests'   => 10,
        'temp_dir'       => sys_get_temp_dir() . '/gsm_yasser_rate',
    ],
    'storage'             => [
        'dir'  => __DIR__ . '/storage',
        'file' => __DIR__ . '/storage/basic_imeis.json',
    ],
    'mock_data'           => [
        'brand'   => 'Sample Brand',
        'model'   => 'Sample Model',
        'summary' => 'Basic hardware summary',
    ],
];

if (empty($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

function isValidLuhn(string $number): bool
{
    if (!preg_match('/^\d{15}$/', $number)) {
        return false;
    }
    $sum = 0;
    $alt = false;
    for ($i = strlen($number) - 1; $i >= 0; $i--) {
        $n = (int)$number[$i];
        if ($alt) {
            $n *= 2;
            if ($n > 9) {
                $n -= 9;
            }
        }
        $sum += $n;
        $alt = !$alt;
    }
    return ($sum % 10 === 0);
}

// إرجاع CSRF Token للواجهة الأمامية
if (isset($_GET['action']) && $_GET['action'] === 'csrf') {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => true, 'csrf_token' => $_SESSION['csrf_token']], JSON_UNESCAPED_UNICODE);
    exit;
}

// معالجة طلب الفحص
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    header('Content-Type: application/json; charset=utf-8');

    $input = json_decode(file_get_contents('php://input'), true) ?: [];
    $lang = strtolower((string)($input['lang'] ?? 'ar'));
    if (!in_array($lang, ['ar', 'en', 'fr'], true)) {
        $lang = 'ar';
    }

    $messages = [
        'ar' => [
            'csrf_invalid'      => 'انتهت صلاحية الجلسة أو طلب غير موثوق. أعد تحميل الصفحة.',
            'invalid_imei'      => 'رقم IMEI غير صالح.',
            'model_not_allowed' => 'هذا الموديل غير مشمول في الفحص المجاني حالياً. اطلب التقرير الكامل عبر واتساب.',
            'rate_limit'        => 'تم تجاوز الحد المسموح للفحص المجاني مؤقتاً. حاول لاحقاً.',
            'api_error'         => 'تعذر جلب البيانات المختصرة حالياً.',
            'unknown_brand'     => 'غير محدد',
            'unknown_model'     => 'طراز أساسي',
            'default_info'      => 'معلومات أولية متوفرة',
        ],
        'en' => [
            'csrf_invalid'      => 'Invalid or expired session token. Please refresh the page.',
            'invalid_imei'      => 'Invalid IMEI number.',
            'model_not_allowed' => 'This model is not included in the free check. Request the full report via WhatsApp.',
            'rate_limit'        => 'Free lookup limit reached temporarily. Please try again later.',
            'api_error'         => 'Unable to fetch basic information right now.',
            'unknown_brand'     => 'Unknown',
            'unknown_model'     => 'Base Model',
            'default_info'      => 'Basic info available',
        ],
        'fr' => [
            'csrf_invalid'      => 'Jeton de session invalide ou expiré. Veuillez actualiser la page.',
            'invalid_imei'      => 'Numéro IMEI invalide.',
            'model_not_allowed' => 'Ce modèle n’est pas inclus dans la vérification gratuite. Demandez le rapport complet via WhatsApp.',
            'rate_limit'        => 'Limite de recherche gratuite atteinte temporairement. Réessayez plus tard.',
            'api_error'         => 'Impossible de récupérer les informations de base pour le moment.',
            'unknown_brand'     => 'Inconnue',
            'unknown_model'     => 'Modèle de base',
            'default_info'      => 'Informations de base disponibles',
        ],
    ];

    $msg = $messages[$lang];

    // 1. التحقق من CSRF Token
    $submittedToken = (string)($input['csrf_token'] ?? '');
    if ($submittedToken === '' || !hash_equals($_SESSION['csrf_token'], $submittedToken)) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        http_response_code(403);
        echo json_encode([
            'ok'         => false,
            'message'    => $msg['csrf_invalid'],
            'csrf_token' => $_SESSION['csrf_token'],
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // 2. التحقق من صيغة IMEI وخوارزمية Luhn
    $imei = preg_replace('/\D/', '', (string)($input['imei'] ?? ''));
    if (!isValidLuhn($imei)) {
        echo json_encode(['ok' => false, 'message' => $msg['invalid_imei']], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // 3. التحقق من أن الرقم ضمن الموديلات/بادئات TAC المسموحة قبل استهلاك API
    $tac = substr($imei, 0, 8);
    $tacBrand = '';
    $tacModel = '';

    if (!empty($config['allowed_models_only'])) {
        if (empty($config['allowed_tac']) || !array_key_exists($tac, $config['allowed_tac'])) {
            echo json_encode([
                'ok'           => false,
                'allow_wa_cta' => true,
                'message'      => $msg['model_not_allowed'],
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $tacEntry = $config['allowed_tac'][$tac];
        if (is_array($tacEntry)) {
            $tacBrand = trim((string)($tacEntry['brand'] ?? ''));
            $tacModel = trim((string)($tacEntry['model'] ?? ''));
        } else {
            $tacModel = trim((string)$tacEntry);
        }
    }

    // 4. تحديد عدد الطلبات لكل IP
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $rateDir = $config['rate_limit']['temp_dir'];
    if (!is_dir($rateDir)) {
        mkdir($rateDir, 0700, true);
    }
    $rateFile = $rateDir . '/' . md5($ip) . '.json';
    $window = (int)$config['rate_limit']['window_seconds'];
    $maxRequests = (int)$config['rate_limit']['max_requests'];

    $now = time();
    $timestamps = file_exists($rateFile) ? (json_decode(file_get_contents($rateFile), true) ?: []) : [];
    $timestamps = array_values(array_filter($timestamps, static fn($t) => ($now - (int)$t) < $window));

    if (count($timestamps) >= $maxRequests) {
        http_response_code(429);
        echo json_encode(['ok' => false, 'message' => $msg['rate_limit']], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $timestamps[] = $now;
    file_put_contents($rateFile, json_encode($timestamps));

    // 5. التخزين المحلي للمعلومات الأساسية لتفادي تكرار استدعاء API
    $storageDir = $config['storage']['dir'];
    if (!is_dir($storageDir)) {
        mkdir($storageDir, 0700, true);
    }
    $storeFile = $config['storage']['file'];

    $fp = fopen($storeFile, 'c+');
    if ($fp === false) {
        echo json_encode(['ok' => false, 'message' => $msg['api_error']], JSON_UNESCAPED_UNICODE);
        exit;
    }

    flock($fp, LOCK_EX);
    $rawContent = stream_get_contents($fp);
    $storeData = $rawContent ? (json_decode($rawContent, true) ?: []) : [];

    if (isset($storeData[$imei]) && is_array($storeData[$imei])) {
        $rawData = $storeData[$imei];
        flock($fp, LOCK_UN);
        fclose($fp);
    } else {
        if (empty($config['api_enabled'])) {
            $rawData = [
                'brand'    => $tacBrand !== '' ? $tacBrand : (string)$config['mock_data']['brand'],
                'model'    => $tacModel !== '' ? $tacModel : (string)$config['mock_data']['model'],
                'summary'  => (string)$config['mock_data']['summary'],
                'saved_at' => $now,
                'source'   => 'mock',
            ];
        } else {
            $sep = str_contains($config['api_url'], '?') ? '&' : '?';
            $apiUrl = $config['api_url'] . $sep . 'imei=' . urlencode($imei);

            $ch = curl_init($apiUrl);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT        => (int)$config['api_timeout'],
                CURLOPT_HTTPHEADER     => [
                    'Authorization: Bearer ' . $config['api_key'],
                    'Accept: application/json',
                ],
            ]);
            $apiResponse = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($apiResponse === false || $httpCode >= 400) {
                flock($fp, LOCK_UN);
                fclose($fp);
                echo json_encode(['ok' => false, 'message' => $msg['api_error']], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $decoded = json_decode($apiResponse, true);
            if (!is_array($decoded)) {
                flock($fp, LOCK_UN);
                fclose($fp);
                echo json_encode(['ok' => false, 'message' => $msg['api_error']], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $apiBrand = trim((string)($decoded['brand'] ?? ''));
            $apiModel = trim((string)($decoded['model'] ?? ''));

            $rawData = [
                'brand'    => $apiBrand !== '' ? $apiBrand : $tacBrand,
                'model'    => $apiModel !== '' ? $apiModel : $tacModel,
                'summary'  => trim((string)($decoded['summary'] ?? '')),
                'saved_at' => $now,
                'source'   => 'api',
            ];
        }

        $storeData[$imei] = $rawData;
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($storeData, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        flock($fp, LOCK_UN);
        fclose($fp);
    }

    echo json_encode([
        'ok'         => true,
        'lang'       => $lang,
        'brand'      => $rawData['brand'] !== '' ? $rawData['brand'] : $msg['unknown_brand'],
        'model'      => $rawData['model'] !== '' ? $rawData['model'] : $msg['unknown_model'],
        'basic_info' => $rawData['summary'] !== '' ? $rawData['summary'] : $msg['default_info'],
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$initialToken = htmlspecialchars($_SESSION['csrf_token'], ENT_QUOTES, 'UTF-8');
$whatsappNumber = htmlspecialchars($config['whatsapp_number'], ENT_QUOTES, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>gsm-Yasser - منصة استعلام مستقلة</title>
</head>
<body>
  <div id="gsm-free-check" dir="rtl">
    <div style="margin-bottom: 10px;">
      <label for="langSelect" id="langLabel">اللغة:</label>
      <select id="langSelect">
        <option value="ar" selected>العربية</option>
        <option value="en">English</option>
        <option value="fr">Français</option>
      </select>
    </div>

    <input type="hidden" id="csrfToken" value="<?= $initialToken ?>" />
    <input
      type="text"
      id="imeiInput"
      inputmode="numeric"
      autocomplete="off"
      maxlength="15"
      placeholder="أدخل رقم IMEI (15 خانة)"
    />
    <button type="button" id="checkBtn">فحص مجاني مختصر</button>

    <div id="resultBox" style="display: none; margin-top: 15px;">
      <p id="summaryText"></p>
      <a id="whatsappLink" href="#" target="_blank" rel="noopener noreferrer" style="display: none;">
        اطلب التقرير الكامل (PDF) عبر واتساب
      </a>
    </div>
  </div>

  <script>
  (() => {
    const WHATSAPP_NUMBER = "<?= $whatsappNumber ?>";
    const ENDPOINT_URL = window.location.pathname;

    const I18N = {
      ar: {
        dir: "rtl",
        langLabel: "اللغة:",
        placeholder: "أدخل رقم IMEI (15 خانة)",
        btn: "فحص مجاني مختصر",
        checking: "جاري التحقق...",
        invalidFormat: "يرجى إدخال رقم مكوّن من 15 خانة صحيحة.",
        networkError: "حدث خطأ في الاتصال بالخادم.",
        deviceLabel: "الجهاز",
        cta: "اطلب التقرير الكامل (PDF) عبر واتساب",
        waMsg: (imei, brand, model) => {
          const info = [brand, model].filter(Boolean).join(" - ");
          return info
            ? `مرحباً، أرغب في طلب التقرير الكامل بصيغة PDF للرقم: ${imei} (${info})`
            : `مرحباً، أرغب في طلب التقرير الكامل بصيغة PDF للرقم: ${imei}`;
        }
      },
      en: {
        dir: "ltr",
        langLabel: "Language:",
        placeholder: "Enter 15-digit IMEI number",
        btn: "Free Quick Check",
        checking: "Checking...",
        invalidFormat: "Please enter a valid 15-digit number.",
        networkError: "Server connection error occurred.",
        deviceLabel: "Device",
        cta: "Order Full Report (PDF) via WhatsApp",
        waMsg: (imei, brand, model) => {
          const info = [brand, model].filter(Boolean).join(" - ");
          return info
            ? `Hello, I would like to request the full PDF report for IMEI: ${imei} (${info})`
            : `Hello, I would like to request the full PDF report for IMEI: ${imei}`;
        }
      },
      fr: {
        dir: "ltr",
        langLabel: "Langue :",
        placeholder: "Entrez le numéro IMEI (15 chiffres)",
        btn: "Vérification rapide gratuite",
        checking: "Vérification en cours...",
        invalidFormat: "Veuillez saisir un numéro valide à 15 chiffres.",
        networkError: "Erreur de connexion au serveur.",
        deviceLabel: "Appareil",
        cta: "Commander le rapport complet (PDF) via WhatsApp",
        waMsg: (imei, brand, model) => {
          const info = [brand, model].filter(Boolean).join(" - ");
          return info
            ? `Bonjour, je souhaite commander le rapport complet en PDF pour l'IMEI : ${imei} (${info})`
            : `Bonjour, je souhaite commander le rapport complet en PDF pour l'IMEI : ${imei}`;
        }
      }
    };

    const container = document.getElementById("gsm-free-check");
    const langSelect = document.getElementById("langSelect");
    const langLabel = document.getElementById("langLabel");
    const csrfInput = document.getElementById("csrfToken");
    const imeiInput = document.getElementById("imeiInput");
    const checkBtn = document.getElementById("checkBtn");
    const resultBox = document.getElementById("resultBox");
    const summaryText = document.getElementById("summaryText");
    const whatsappLink = document.getElementById("whatsappLink");

    let currentLang = "ar";
    let lastResultData = null;
    let lastImei = "";
    let showFallbackWa = false;
    let isChecking = false;

    async function loadCsrfToken() {
      try {
        const res = await fetch(`${ENDPOINT_URL}?action=csrf`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store"
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.csrf_token) {
          csrfInput.value = data.csrf_token;
        }
      } catch (_) {}
    }

    function updateWhatsappCta(imei, brand = "", model = "") {
      const t = I18N[currentLang];
      whatsappLink.textContent = t.cta;
      const msg = encodeURIComponent(t.waMsg(imei, brand, model));
      whatsappLink.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`;
      whatsappLink.style.display = "inline-block";
    }

    function renderResult() {
      if (!lastImei) return;
      const t = I18N[currentLang];

      if (lastResultData) {
        const brand = lastResultData.brand || "";
        const model = lastResultData.model || "";
        const info = lastResultData.basic_info || "";
        summaryText.textContent = `${t.deviceLabel}: ${brand} - ${model} (${info})`;
        updateWhatsappCta(lastImei, brand, model);
      } else if (showFallbackWa) {
        updateWhatsappCta(lastImei);
      }
    }

    function applyLanguage(lang) {
      currentLang = Object.prototype.hasOwnProperty.call(I18N, lang) ? lang : "ar";
      const t = I18N[currentLang];
      container.setAttribute("dir", t.dir);
      langLabel.textContent = t.langLabel;
      imeiInput.placeholder = t.placeholder;
      checkBtn.textContent = t.btn;
      whatsappLink.textContent = t.cta;

      if (lastImei && (lastResultData || showFallbackWa)) {
        renderResult();
      }
    }

    imeiInput.addEventListener("input", () => {
      const cleaned = imeiInput.value.replace(/\D/g, "").slice(0, 15);
      if (imeiInput.value !== cleaned) {
        imeiInput.value = cleaned;
      }
    });

    langSelect.addEventListener("change", (e) => {
      applyLanguage(e.target.value);
    });

    checkBtn.addEventListener("click", async () => {
      if (isChecking) return;

      const t = I18N[currentLang];
      const imei = imeiInput.value.trim();

      lastResultData = null;
      lastImei = "";
      showFallbackWa = false;
      whatsappLink.style.display = "none";

      if (!/^\d{15}$/.test(imei)) {
        summaryText.textContent = t.invalidFormat;
        resultBox.style.display = "block";
        return;
      }

      if (!csrfInput.value) {
        await loadCsrfToken();
      }

      isChecking = true;
      checkBtn.disabled = true;
      summaryText.textContent = t.checking;
      resultBox.style.display = "block";

      try {
        const res = await fetch(ENDPOINT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            imei,
            lang: currentLang,
            csrf_token: csrfInput.value
          })
        });

        const data = await res.json();

        if (data && data.csrf_token) {
          csrfInput.value = data.csrf_token;
        }

        if (!res.ok || !data || !data.ok) {
          summaryText.textContent = (data && data.message) || t.networkError;
          if (data && data.allow_wa_cta) {
            lastImei = imei;
            showFallbackWa = true;
            updateWhatsappCta(imei);
          }
          return;
        }

        lastImei = imei;
        lastResultData = data;
        renderResult();
      } catch (_) {
        summaryText.textContent = t.networkError;
      } finally {
        isChecking = false;
        checkBtn.disabled = false;
      }
    });

    applyLanguage("ar");
    if (!csrfInput.value) {
      loadCsrfToken();
    }
  })();
  </script>
</body>
</html>
