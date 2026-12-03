<?php
// ==========================================
// 1. إعدادات الربط مع WhatsApp Cloud API
// ==========================================
$verify_token = "GSM_YASSER_VERIFY_2026"; // ضع نفس الكلمة في لوحة Meta عند إعداد Webhook
$access_token = "EAAxxxxxxxxxxxxxxx";     // ضع هنا رمز الوصول الدائم (System User Token)
$phone_number_id = "123456789012345";     // ضع هنا Phone Number ID من لوحة Meta

// ==========================================
// 2. التحقق من Webhook (خاص بـ Meta)
// ==========================================
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $mode = $_GET['hub_mode'] ?? '';
    $token = $_GET['hub_verify_token'] ?? '';
    $challenge = $_GET['hub_challenge'] ?? '';

    if ($mode === 'subscribe' && $token === $verify_token) {
        http_response_code(200);
        echo $challenge;
        exit;
    } else {
        http_response_code(403);
        exit;
    }
}

// ==========================================
// 3. استقبال ومعالجة الرسائل الواردة
// ==========================================
$input = file_get_contents('php://input');
$data = json_decode($input, true);

// الرد فوراً برمز 200 لمنع Meta من إعادة إرسال نفس الرسالة
http_response_code(200);

if (isset($data['entry'][0]['changes'][0]['value']['messages'][0])) {
    $message = $data['entry'][0]['changes'][0]['value']['messages'][0];
    $from = $message['from']; // رقم هاتف العميل
    $msg_type = $message['type'];

    // التعامل مع الرسائل النصية فقط
    if ($msg_type === 'text') {
        $text = trim($message['text']['body']);
        $reply = "";

        // ------------------------------------------
        // الحالة 1: رسالة "طلب فحص مدفوع - GSM Yasser Server"
        // ------------------------------------------
        if (strpos($text, 'طلب فحص مدفوع') !== false) {
            preg_match('/Ref:\s*([^\n\r]+)/i', $text, $ref_match);
            preg_match('/Service:\s*([^\n\r]+)/i', $text, $service_match);
            preg_match('/Payment:\s*([^\n\r]+)/i', $text, $payment_match);
            preg_match('/IMEI:\s*([0-9A-Za-z]+)/i', $text, $imei_match);

            $ref = trim($ref_match[1] ?? 'غير محدد');
            $service = trim($service_match[1] ?? 'غير محدد');
            $payment = trim($payment_match[1] ?? 'غير محدد');
            $imei = trim($imei_match[1] ?? 'غير محدد');

            $reply = "أهلاً بك في *GSM Yasser Server* 👋\n"
                   . "تم استلام طلب الفحص المدفوع بنجاح وهو قيد المراجعة الآن.\n\n"
                   . "📋 *تفاصيل طلبك:*\n"
                   . "• *رقم المرجع:* {$ref}\n"
                   . "• *الخدمة:* {$service}\n"
                   . "• *رقم IMEI:* {$imei}\n"
                   . "• *طريقة الدفع:* {$payment}\n\n"
                   . "⏳ جاري تجهيز التقرير بصيغة *PDF*. سنعلمك فور جهوزه لإتمام خطوة الدفع واستلام الملف.";
        }
        // ------------------------------------------
        // الحالة 2: رسالة استفسار "مرحباً | GSM Yasser Server"
        // ------------------------------------------
        elseif (strpos($text, 'GSM Yasser Server') !== false && strpos($text, 'IMEI:') !== false) {
            preg_match('/IMEI:\s*([0-9A-Za-z]+)/i', $text, $imei_match);
            $imei = trim($imei_match[1] ?? '');

            $reply = "مرحباً بك في *GSM Yasser Server* 👋\n"
                   . "تم استلام رقم IMEI الخاص بجهازك: *{$imei}*\n\n"
                   . "للحصول على تقرير PDF مفصل، اختر الخدمة المطلوبة:\n"
                   . "1️⃣ *فحص GSX + Sold By + Repairs*\n"
                   . "2️⃣ *فحص حالة iCloud / الشبكة / الضمان*\n"
                   . "3️⃣ *خدمات أخرى (تفعيل برامج / شحن ألعاب)*\n\n"
                   . "أرسل رقم الخدمة أو أكمل الطلب مباشرة من الموقع.";
        }
        // ------------------------------------------
        // الحالة 3: أي رسالة ترحيب أو استفسار عام
        // ------------------------------------------
        else {
            $reply = "أهلاً بك في *GSM Yasser Server* 👋\n"
                   . "منصة استعلام مستقلة وخدمات رقمية.\n\n"
                   . "يمكنك طلب الفحص مباشرة عبر موقعنا أو إرسال رقم الـ *IMEI* هنا وسيتم الرد عليك بالتفاصيل.";
        }

        // إرسال الرد للعميل
        if (!empty($reply)) {
            sendWhatsAppMessage($phone_number_id, $access_token, $from, $reply);
        }
    }
}

// ==========================================
// 4. دالة الإرسال عبر WhatsApp Cloud API
// ==========================================
function sendWhatsAppMessage($phone_id, $token, $to, $message_text) {
    $url = "https://graph.facebook.com/v21.0/{$phone_id}/messages";

    $payload = [
        "messaging_product" => "whatsapp",
        "recipient_type" => "individual",
        "to" => $to,
        "type" => "text",
        "text" => [
            "preview_url" => false,
            "body" => $message_text
        ]
    ];

    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        "Authorization: Bearer {$token}",
        "Content-Type: application/json"
    ]);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_exec($ch);
    curl_close($ch);
}
?>
