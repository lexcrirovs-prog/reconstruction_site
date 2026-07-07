<?php
/**
 * Приём лидов связки «подбор котла» (квиз, КП, опросный лист, виджеты).
 * POST JSON: { name, phone, email?, context, payload?: {..произвольные поля..},
 *              utm?: {}, page?, timestamp? }
 * Письмо — на завод; копия — клиенту, если указан email.
 * Сделан по образцу send-lead.php калькулятора (тот не трогаем).
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405); echo json_encode(['error' => 'Method not allowed']); exit;
}

$input = json_decode(file_get_contents('php://input'), true);
if (!$input || empty($input['name']) || empty($input['phone'])) {
    http_response_code(400); echo json_encode(['error' => 'Missing required fields']); exit;
}

function clean($str) {
    return htmlspecialchars(strip_tags(trim($str ?? '')), ENT_QUOTES, 'UTF-8');
}

$name    = clean($input['name']);
$phone   = clean($input['phone']);
$email   = clean($input['email'] ?? '');
$context = clean($input['context'] ?? 'site-lead');
$page    = clean($input['page'] ?? '');
$ts      = clean($input['timestamp'] ?? date('c'));

$CONTEXT_TITLES = [
    'podbor-kp'       => 'Предварительное КП (квиз «Подбор котла»)',
    'podbor-exact'    => 'Запрос точного КП (квиз «Подбор котла»)',
    'oprosnyj-list'   => 'Опросный лист онлайн',
    'widget-3d'       => 'Заявка из виджета комплектаций',
    'product-order'   => 'Заказ со страницы котла (тестовая карточка)',
];
$subjectText = $CONTEXT_TITLES[$context] ?? ('Заявка с сайта: ' . $context);

function rows_from_array($arr, $prefix = '') {
    $rows = '';
    foreach ($arr as $k => $v) {
        if (is_array($v)) { $rows .= rows_from_array($v, $prefix . clean($k) . ' / '); continue; }
        $v = clean(is_bool($v) ? ($v ? 'да' : 'нет') : (string)$v);
        if ($v === '') continue;
        $rows .= '<tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">'
              . $prefix . clean($k) . '</td><td style="padding:8px;border:1px solid #ddd;">' . $v . '</td></tr>';
    }
    return $rows;
}

$rows  = '<tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">ФИО</td><td style="padding:8px;border:1px solid #ddd;">' . $name . '</td></tr>';
$rows .= '<tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">Телефон</td><td style="padding:8px;border:1px solid #ddd;">' . $phone . '</td></tr>';
if ($email) $rows .= '<tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">Email</td><td style="padding:8px;border:1px solid #ddd;">' . $email . '</td></tr>';
if (!empty($input['payload']) && is_array($input['payload'])) $rows .= rows_from_array($input['payload']);
if (!empty($input['utm']) && is_array($input['utm']))         $rows .= rows_from_array($input['utm']);
if ($page) $rows .= '<tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">Страница</td><td style="padding:8px;border:1px solid #ddd;">' . $page . '</td></tr>';
$rows .= '<tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">Время</td><td style="padding:8px;border:1px solid #ddd;">' . $ts . '</td></tr>';

$html = '<h2 style="font-family:Arial,sans-serif;">' . $subjectText . '</h2>'
      . '<table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">' . $rows . '</table>';

$to      = 'premium-gas@mail.ru';
$subject = '=?UTF-8?B?' . base64_encode($subjectText) . '?=';
$headers = "MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n"
         . "From: site@kotelgavno.ru\r\nReply-To: " . ($email ?: 'noreply@kotelgavno.ru') . "\r\n";

$ok = mail($to, $subject, $html, $headers);

// копия клиенту
if ($ok && $email && filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $clientSubject = '=?UTF-8?B?' . base64_encode('Ваша заявка на заводе «Премиум Газ»') . '?=';
    $clientHtml = '<p style="font-family:Arial,sans-serif;">Здравствуйте, ' . $name . '!</p>'
        . '<p style="font-family:Arial,sans-serif;">Мы получили вашу заявку — инженер свяжется с вами в рабочее время. Копия данных ниже.</p>'
        . $html
        . '<p style="font-family:Arial,sans-serif;">Завод «Премиум Газ», г. Энгельс · kotelpremium.ru</p>';
    @mail($email, $clientSubject, $clientHtml, "MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nFrom: site@kotelgavno.ru\r\n");
}

echo json_encode($ok ? ['ok' => true] : ['error' => 'mail failed']);
if (!$ok) http_response_code(500);
