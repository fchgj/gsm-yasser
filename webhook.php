<?php
// ==========================================
// 1. إعدادات الربط مع WhatsApp Cloud API
// ==========================================
$verify_token    = "GSM_YASSER_VERIFY_2026"; // ضع نفس الكلمة في لوحة Meta عند إعداد Webhook
$access_token    = "EAAxxxxxxxxxxxxxxx";     // ضع هنا رمز الوصول الدائم (System User Token)
$phone_number_id = "123456789012345";     // ضع هنا Phone Number ID من لوحة Meta
$app_secret      = "";                      // اختياري: ضع App Secret من Meta لتفعيل التحقق من X-Hub-Signature-256

// ==========================================
// 2. التحقق من Webhook (خاص بـ Meta)
// ==========================================
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
    $mode      = $_GET['hub_mode'] ?? '';
    $token     = $_GET['hub_verify_token'] ?? '';
    $challenge = $_GET['hub_challenge'] ?? '';

    if ($mode === 'subscribe' && hash_equals($verify_token, (string) $token)) {
        http_response_code(200);
        header('Content-Type: text/plain; charset=utf-8');
        echo (string) $challenge;
        exit;
    }

    http_response_code(403);
    exit;
}

// السماح فقط بطلبات POST بعد GET
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    exit;
}

// ==========================================
// 3. قراءة الحمولة والتحقق الاختياري من التوقيع
// ==========================================
$input = file_get_contents('php://input');
if ($input === false || $input === '') {
    http_response_code(400);
    exit;
}

if ($app_secret !== '') {
    $signatureHeader = $_SERVER['HTTP_X_HUB_SIGNATURE_256'] ?? '';
    $expectedSig     = 'sha256=' . hash_hmac('sha256', $input, $app_secret);
    if (!hash_equals($expectedSig, (string) $signatureHeader)) {
        http_response_code(401);
        exit;
    }
}

$data = json_decode($input, true);

// الرد فوراً برمز 200 لمنع Meta من إعادة إرسال نفس الرسالة
http_response_code(200);
header('Content-Type: application/json; charset=utf-8');

if (!is_array($data)) {
    echo json_encode(['status' => 'ignored']);
    exit;
}

$value    = $data['entry'][0]['changes'][0]['value'] ?? null;
$messages = is_array($value['messages'] ?? null) ? $value['messages'] : [];

if (empty($messages)) {
    echo json_encode(['status' => 'no_messages']);
    exit;
}

$message  = $messages[0];
$from     = preg_replace('/\D+/', '', (string) ($message['from'] ?? ''));
$msg_type = (string) ($message['type'] ?? '');

if ($from === '' || $msg_type !== 'text') {
    echo json_encode(['status' => 'unsupported_type']);
    exit;
}

$raw_text = (string) ($message['text']['body'] ?? '');
$text     = trim(function_exists('mb_substr') ? mb_substr($raw_text, 0, 1500, 'UTF-8') : substr($raw_text, 0, 1500));

if ($text === '') {
    echo json_encode(['status' => 'empty_text']);
    exit;
}

$reply = buildReplyMessage($text);

if ($reply !== '') {
    sendWhatsAppMessage($phone_number_id, $access_token, $from, $reply);
}

echo json_encode(['status' => 'ok']);

// ==========================================
// 4. بناء الرد حسب نوع الاستفسار
// ==========================================
function sanitizeField(string $val, string $fallback = 'غير محدد'): string {
    $clean = trim(preg_replace('/[\r\n\t]+/', ' ', $val) ?? '');
    return $clean !== '' ? $clean : $fallback;
}

function buildReplyMessage(string $text): string {
    // الحالة 1: رسالة "طلب فحص مدفوع - GSM Yasser Server"
    if (strpos($text, 'طلب فحص مدفوع') !== false) {
        preg_match('/Ref:\s*([^\r\n]+)/i', $text, $ref_match);
        preg_match('/Service:\s*([^\r\n]+)/i', $text, $service_match);
        preg_match('/Payment:\s*([^\r\n]+)/i', $text, $payment_match);
        preg_match('/IMEI:\s*([0-9A-Za-z]+)/i', $text, $imei_match);

        $ref     = sanitizeField($ref_match[1] ?? '');
        $service = sanitizeField($service_match[1] ?? '');
        $payment = sanitizeField($payment_match[1] ?? '');
        $imei    = sanitizeField($imei_match[1] ?? '');

        return "أهلاً بك في *GSM Yasser Server* 👋\n"
             . "تم استلام طلب الفحص المدفوع بنجاح وهو قيد المراجعة الآن.\n\n"
             . "📋 *تفاصيل طلبك:*\n"
             . "• *رقم المرجع:* {$ref}\n"
             . "• *الخدمة:* {$service}\n"
             . "• *رقم IMEI:* {$imei}\n"
             . "• *طريقة الدفع:* {$payment}\n\n"
             . "⏳ جاري تجهيز التقرير بصيغة *PDF*. سنعلمك فور جهوزه لإتمام خطوة الدفع واستلام الملف.";
    }

    // الحالة 2: رسالة استفسار تتضمن GSM Yasser Server ورقم IMEI
    if (strpos($text, 'GSM Yasser Server') !== false && preg_match('/IMEI:\s*([0-9A-Za-z]+)/i', $text, $imei_match)) {
        $imei = sanitizeField($imei_match[1] ?? '');

        return "مرحباً بك في *GSM Yasser Server* 👋\n"
             . "تم استلام رقم IMEI الخاص بجهازك: *{$imei}*\n\n"
             . "للحصول على تقرير PDF مفصل، اختر الخدمة المطلوبة:\n"
             . "1️⃣ *فحص GSX + Sold By + Repairs*\n"
             . "2️⃣ *فحص حالة iCloud / الشبكة / الضمان*\n"
             . "3️⃣ *خدمات رقمية أخرى (برامج / شحن ألعاب)*\n\n"
             . "أرسل رقم الخدمة أو أكمل الطلب مباشرة من الموقع.";
    }

    // الحالة 3: رسالة ترحيب أو استفسار عام
    return "أهلاً بك في *GSM Yasser Server* 👋\n"
         . "منصة استعلام مستقلة وخدمات رقمية.\n\n"
         . "يمكنك طلب الفحص مباشرة عبر موقعنا أو إرسال رقم الـ *IMEI* هنا وسيتم الرد عليك بالتفاصيل.";
}

// ==========================================
// 5. دالة الإرسال عبر WhatsApp Cloud API
// ==========================================
function sendWhatsAppMessage(string $phone_id, string $token, string $to, string $message_text): bool {
    if ($phone_id === '' || $token === '' || $to === '') {
        return false;
    }

    $url = "https://graph.facebook.com/v21.0/{$phone_id}/messages";

    $payload = [
        "messaging_product" => "whatsapp",
        "recipient_type"    => "individual",
        "to"                => $to,
        "type"              => "text",
        "text"              => [
            "preview_url" => false,
            "body"        => $message_text
        ]
    ];

    $jsonPayload = json_encode($payload, JSON_UNESCAPED_UNICODE);
    if ($jsonPayload === false) {
        return false;
    }

    $ch = curl_init($url);
    if ($ch === false) {
        return false;
    }

    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $jsonPayload,
        CURLOPT_HTTPHEADER     => [
            "Authorization: Bearer {$token}",
            "Content-Type: application/json"
        ],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_CONNECTTIMEOUT => 10
    ]);

    $response = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr  = curl_error($ch);
    curl_close($ch);

    if ($response === false || $curlErr !== '' || $httpCode >= 400) {
        error_log("WhatsApp Cloud API error (HTTP {$httpCode}): {$curlErr} - {$response}");
        return false;
    }

    return true;
}
