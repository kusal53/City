<?php



require_once __DIR__ . '/../api/lib/config.php';

date_default_timezone_set('UTC');

$dsn = sprintf('mysql:host=%s;port=%s;charset=utf8mb4', config('DB_HOST', '127.0.0.1'), config('DB_PORT', '3306'));
$pdo = new PDO($dsn, config('DB_USER', 'root'), config('DB_PASS', ''), [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

$pdo->exec("SET time_zone = '+00:00'");
$pdo->exec(file_get_contents(__DIR__ . '/schema.sql'));
$pdo->exec('USE ' . config('DB_NAME', 'complainkendra'));

echo "Schema applied.\n";

function hours_ago($hours)
{
    return gmdate('Y-m-d H:i:s', time() - $hours * 3600);
}

function insert(PDO $pdo, $table, $row)
{
    $columns = implode(', ', array_keys($row));
    $placeholders = implode(', ', array_fill(0, count($row), '?'));
    $pdo->prepare("INSERT INTO $table ($columns) VALUES ($placeholders)")->execute(array_values($row));
    return (int) $pdo->lastInsertId();
}

/* ---------------- wards ---------------- */

$wards = [];
foreach ([
    ['Ward 10', 27.6893, 85.3406],
    ['Ward 11', 27.6975, 85.3560],
    ['Ward 12', 27.6788, 85.3494],
    ['Ward 13', 27.7008, 85.3752],
    ['Ward 32', 27.6774, 85.3470],
] as [$name, $lat, $lng]) {
    $wards[$name] = insert($pdo, 'wards', ['name' => $name, 'center_lat' => $lat, 'center_lng' => $lng]);
}

/* ---------------- users ---------------- */

$password = password_hash('citizen123', PASSWORD_DEFAULT);
$users = [];

$people = [
    ['Rahul', 'Sharma', 'rahul.sharma@email.com', '98 1234 5678', 'Ward 12', 'Koteshwor', 'Resident of Ward 12. Passionate about civic engagement.', 'resident', null],
    ['Sarah', 'Mitchell', 'sarah.mitchell@email.com', '98 2345 6789', 'Ward 12', 'Koteshwor', '', 'resident', null],
    ['David', 'Chen', 'david.chen@email.com', '98 3456 7890', 'Ward 12', 'Tinkune', '', 'resident', null],
    ['Anita', 'Gurung', 'anita.gurung@email.com', '98 4567 8901', 'Ward 12', 'Koteshwor', '', 'resident', null],
    ['Bikash', 'Thapa', 'bikash.thapa@email.com', '98 5678 9012', 'Ward 12', 'Tinkune', '', 'resident', null],
    ['Meera', 'Joshi', 'meera.joshi@email.com', '98 6789 0123', 'Ward 12', 'Gothatar', '', 'resident', null],
    ['Prakash', 'Adhikari', 'prakash.adhikari@email.com', '98 7890 1234', 'Ward 12', 'Koteshwor', '', 'resident', null],
    ['Nisha', 'Rai', 'nisha.rai@email.com', '98 8901 2345', 'Ward 12', 'Koteshwor', '', 'resident', null],
    ['Sunil', 'Karki', 'sunil.karki@email.com', '98 9012 3456', 'Ward 12', 'Tinkune', '', 'resident', null],
    ['Kiran', 'Shrestha', 'kiran.shrestha@email.com', '98 1122 3344', 'Ward 11', 'Sinamangal', '', 'resident', null],
    ['Puja', 'Lama', 'puja.lama@email.com', '98 2233 4455', 'Ward 10', 'New Baneshwor', '', 'resident', null],
    ['Rajesh', 'Kumar', 'rajesh.kumar@ward.gov.np', '98 3344 5566', 'Ward 12', 'Koteshwor', '', 'authority', 'Public Works Department'],
    ['Sita', 'Bhandari', 'sita.bhandari@ward.gov.np', '98 4455 6677', 'Ward 12', 'Koteshwor', '', 'authority', 'Water Supply Division'],
];

foreach ($people as $index => [$first, $last, $email, $mobile, $ward, $area, $bio, $role, $organisation]) {
    $id = insert($pdo, 'users', [
        'first_name' => $first,
        'last_name' => $last,
        'email' => $email,
        'password_hash' => $password,
        'mobile' => $mobile,
        'role' => $role,
        'organisation' => $organisation,
        'bio' => $bio,
        'area' => $area,
        'ward_id' => $wards[$ward],
        'created_at' => hours_ago(24 * (240 - $index * 4)),
        // The seeded accounts are already confirmed, so they can sign in straight away.
        'email_verified_at' => hours_ago(24 * (240 - $index * 4)),
    ]);

    $users["$first $last"] = $id;
    insert($pdo, 'user_settings', ['user_id' => $id]);
}

/* ---------------- reports ---------------- */

$residents = array_values(array_diff(array_values($users), [$users['Rajesh Kumar'], $users['Sita Bhandari']]));

$reportSeed = [
    ['CK-1042', 'Rahul Sharma', 'Ward 12', 'road', 'Large pothole on main road', 'A deep pothole near the Koteshwor crossing pushes bikes into oncoming traffic every evening.', 'Koteshwor Chowk, Ward 12', 27.6785, 85.3492, 'resolved', 72, 6, 'Pothole filled and road resurfaced', 'Public Works Department', 10],
    ['CK-1055', 'Rahul Sharma', 'Ward 12', 'water', 'No water supply for three days', 'The whole block has had no supply since Sunday morning.', 'Sinamangal Marg, Ward 12', 27.6903, 85.3521, 'in_progress', 52, 20, null, null, 6],
    ['CK-1061', 'Rahul Sharma', 'Ward 12', 'lighting', 'Street light not working near park', 'Two poles outside the community park have been dark for a week.', 'Koteshwor Park, Ward 12', 27.6802, 85.3465, 'pending', 30, 30, null, null, 3],
    ['CK-1067', 'Rahul Sharma', 'Ward 12', 'waste', 'Garbage not collected this week', 'Collection van skipped the lane on both scheduled days.', 'Block C, Ward 12', 27.6771, 85.3521, 'pending', 21, 21, null, null, 4],
    ['CK-1071', 'Rahul Sharma', 'Ward 12', 'power', 'Frequent power cuts in the evening', 'Supply drops for 20 to 30 minutes almost every night between 7 and 9.', 'Tinkune, Ward 12', 27.6845, 85.3438, 'pending', 9, 9, null, null, 7],
    ['CK-1012', 'Rahul Sharma', 'Ward 12', 'road', 'Broken footpath slab', 'A cracked slab outside the school gate is a trip hazard for children.', 'School Lane, Ward 12', 27.6812, 85.3510, 'resolved', 24 * 12, 24 * 8, 'Footpath slab replaced', 'Ward 12 Office', 8],
    ['CK-1074', 'Sarah Mitchell', 'Ward 12', 'water', 'Drain overflowing near bus stop', 'Water collects on the footpath and commuters have to step onto the road.', 'Koteshwor Bus Stop, Ward 12', 27.6779, 85.3485, 'in_progress', 14, 5, null, null, 9],
    ['CK-1073', 'David Chen', 'Ward 12', 'road', 'Road markings faded at junction', 'Zebra crossing is barely visible after the monsoon.', 'Tinkune Junction, Ward 12', 27.6851, 85.3421, 'pending', 16, 16, null, null, 6],
    ['CK-1070', 'Anita Gurung', 'Ward 12', 'waste', 'Illegal dumping behind the market', 'Construction waste has been left at the back lane for over a week.', 'New Market Lane, Ward 12', 27.6764, 85.3502, 'pending', 26, 26, null, null, 5],
    ['CK-1066', 'Bikash Thapa', 'Ward 12', 'lighting', 'Dark stretch on the river path', 'None of the lights along the walking path switch on after dusk.', 'Riverside Path, Ward 12', 27.6822, 85.3552, 'in_progress', 40, 12, null, null, 8],
    ['CK-1058', 'Meera Joshi', 'Ward 12', 'power', 'Leaning electricity pole', 'The pole outside house 24 tilted further after the last storm.', 'Gothatar Road, Ward 12', 27.6869, 85.3567, 'resolved', 60, 18, 'Pole straightened and re-anchored', 'Nepal Electricity Authority', 10],
    ['CK-1051', 'Prakash Adhikari', 'Ward 12', 'others', 'Stray dogs near the school gate', 'A pack gathers around the gate at closing time.', 'School Lane, Ward 12', 27.6814, 85.3506, 'pending', 64, 64, null, null, 4],
    ['CK-1044', 'Nisha Rai', 'Ward 12', 'water', 'Leaking pipeline wasting supply', 'A joint near the tank has been leaking for days.', 'Ward 12 Water Tank', 27.6796, 85.3448, 'resolved', 90, 30, 'Pipeline joint replaced', 'Water Supply Division', 11],
    ['CK-1039', 'Sunil Karki', 'Ward 12', 'road', 'Manhole cover missing', 'An open manhole on the service lane is unmarked at night.', 'Service Lane, Ward 12', 27.6758, 85.3479, 'resolved', 120, 48, 'New cover fitted and lane inspected', 'Public Works Department', 11],
    ['CK-1069', 'Kiran Shrestha', 'Ward 11', 'water', 'Blocked drain floods the lane', 'Every shower leaves the lane under water for hours.', 'Airport Road, Ward 11', 27.6968, 85.3572, 'in_progress', 28, 10, null, null, 3],
    ['CK-1063', 'Puja Lama', 'Ward 10', 'road', 'Cracked road surface near the chowk', 'The surface has broken up where the buses stop.', 'New Baneshwor Chowk, Ward 10', 27.6889, 85.3402, 'pending', 34, 34, null, null, 2],
];

$reports = [];
$voterCursor = 0;

foreach ($reportSeed as [$ticket, $author, $ward, $category, $title, $description, $location, $lat, $lng, $status, $createdHours, $updatedHours, $summary, $resolvedBy, $voteCount]) {
    $id = insert($pdo, 'reports', [
        'ticket_id' => $ticket,
        'user_id' => $users[$author],
        'ward_id' => $wards[$ward],
        'category' => $category,
        'title' => $title,
        'description' => $description,
        'location' => $location,
        'latitude' => $lat,
        'longitude' => $lng,
        'status' => $status,
        'resolution_summary' => $summary,
        'resolved_by' => $resolvedBy,
        'resolved_at' => $status === 'resolved' ? hours_ago($updatedHours) : null,
        'created_at' => hours_ago($createdHours),
        'updated_at' => hours_ago($updatedHours),
    ]);

    $reports[$ticket] = $id;

    for ($i = 0; $i < $voteCount; $i++) {
        $voter = $residents[($voterCursor + $i) % count($residents)];
        insert($pdo, 'report_upvotes', ['report_id' => $id, 'user_id' => $voter, 'created_at' => hours_ago($updatedHours)]);
    }
    $voterCursor += 3;
}

/* ---------------- comments ---------------- */

$commentSeed = [
    ['CK-1042', null, 'Rajesh Kumar', 'Thank you for bringing this to our attention. Our field team has inspected the site and the repair is scheduled.', 2, 9],
    ['CK-1042', null, 'Sarah Mitchell', "I passed by this yesterday evening, and it's getting worse by the hour.", 5, 6],
    ['CK-1042', 1, 'David Chen', 'Agreed. I saw a cyclist almost lose control this morning.', 1, 3],
    ['CK-1055', null, 'Sita Bhandari', 'A tanker has been arranged for the block while the main line is repaired.', 20, 7],
    ['CK-1074', null, 'Anita Gurung', 'Same problem on the opposite side of the road after any rain.', 9, 4],
];

$commentIds = [];

foreach ($commentSeed as $index => [$ticket, $parentIndex, $author, $body, $hours, $voteCount]) {
    $id = insert($pdo, 'comments', [
        'report_id' => $reports[$ticket],
        'parent_comment_id' => $parentIndex === null ? null : $commentIds[$parentIndex],
        'user_id' => $users[$author],
        'body' => $body,
        'created_at' => hours_ago($hours),
    ]);

    $commentIds[$index] = $id;

    for ($i = 0; $i < $voteCount; $i++) {
        insert($pdo, 'comment_upvotes', ['comment_id' => $id, 'user_id' => $residents[($index + $i) % count($residents)]]);
    }
}

/* ---------------- notifications ---------------- */

foreach ([
    ['status', 'CK-1042', 'CK-1042 resolved', 'Pothole filled and road resurfaced by Public Works Department.', 0, 6],
    ['comment', 'CK-1042', 'Official response on CK-1042', 'Officer Rajesh Kumar replied to your report.', 0, 2],
    ['status', 'CK-1055', 'CK-1055 is in progress', 'Water Supply Division has picked up your report.', 0, 20],
    ['status', 'CK-1012', 'CK-1012 resolved', 'Footpath slab replaced by Ward 12 Office.', 1, 24 * 8],
] as [$type, $ticket, $title, $body, $isRead, $hours]) {
    insert($pdo, 'notifications', [
        'user_id' => $users['Rahul Sharma'],
        'type' => $type,
        'report_id' => $reports[$ticket],
        'title' => $title,
        'body' => $body,
        'is_read' => $isRead,
        'created_at' => hours_ago($hours),
    ]);
}

printf(
    "Seeded %d wards, %d users, %d reports and %d comments.\n",
    count($wards),
    count($users),
    count($reports),
    count($commentIds),
);
