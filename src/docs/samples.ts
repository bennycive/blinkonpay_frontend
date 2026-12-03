// The code examples of the API documentation. Plain data: no imports, so that the examples
// can also be written to files and run against a test server.
// Every example reads its secrets from the environment:
//   BLINQON_PAY_KEY         the full API token, key.secret
//   BLINQON_PAY_IPN_SECRET  the IPN signing secret

export const LANGUAGES = [
  { id: 'curl', label: 'cURL', file: 'sh' },
  { id: 'php', label: 'PHP', file: 'php' },
  { id: 'python', label: 'Python', file: 'py' },
  { id: 'javascript', label: 'JavaScript', file: 'js' },
  { id: 'node', label: 'Node.js', file: 'mjs' },
  { id: 'java', label: 'Java', file: 'java' },
] as const;
export type Language = (typeof LANGUAGES)[number]['id'];
export type Sample = 'create' | 'read' | 'balance' | 'ipn';

export function samples(base: string): Record<Sample, Record<Language, string>> {
  return {
    // ------------------------------------------------------------ create a payment
    create: {
      curl: `curl -X POST ${base}/v1/pay/payments \\
  -H "Authorization: Bearer $BLINQON_PAY_KEY" \\
  -H "Idempotency-Key: order-1001-attempt-1" \\
  -H "Content-Type: application/json" \\
  -d '{"amount":"15000","description":"Order 1001","reference":"1001","return_url":"https://shop.example.com/done"}'`,

      php: `<?php
$body = json_encode([
    'amount' => '15000',
    'description' => 'Order 1001',
    'reference' => '1001',
    'return_url' => 'https://shop.example.com/done',
]);

$request = curl_init('${base}/v1/pay/payments');
curl_setopt_array($request, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $body,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_HTTPHEADER => [
        'Authorization: Bearer ' . getenv('BLINQON_PAY_KEY'),
        'Idempotency-Key: order-1001-attempt-1',
        'Content-Type: application/json',
    ],
]);
$response = curl_exec($request);
$status = curl_getinfo($request, CURLINFO_HTTP_CODE);

if ($response === false || $status >= 300) {
    throw new RuntimeException("Payment not created ($status): " . ($response ?: curl_error($request)));
}
$payment = json_decode($response, true);
echo $payment['checkout_url'], PHP_EOL;   // send your customer here`,

      python: `import json
import os
import urllib.request

body = json.dumps({
    "amount": "15000",
    "description": "Order 1001",
    "reference": "1001",
    "return_url": "https://shop.example.com/done",
}).encode()

request = urllib.request.Request(
    "${base}/v1/pay/payments",
    data=body,
    headers={
        "Authorization": "Bearer " + os.environ["BLINQON_PAY_KEY"],
        "Idempotency-Key": "order-1001-attempt-1",
        "Content-Type": "application/json",
    },
)
# an error status raises urllib.error.HTTPError
with urllib.request.urlopen(request, timeout=30) as response:
    payment = json.load(response)

print(payment["checkout_url"])  # send your customer here`,

      javascript: `// In the browser. NEVER put your API key in a web page: anyone could read it.
// This calls YOUR server (see the PHP, Python, Node.js or Java example), which holds
// the key, creates the payment and answers with { "checkout_url": "..." }.
async function payNow(orderId) {
  const response = await fetch('/my-server/create-payment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId }), // let your server decide the amount
  });
  if (!response.ok) throw new Error('The payment could not be started.');
  const { checkout_url } = await response.json();
  window.location.assign(checkout_url);
}`,

      node: `// Node.js 18 or newer, on your server
const response = await fetch('${base}/v1/pay/payments', {
  method: 'POST',
  headers: {
    Authorization: \`Bearer \${process.env.BLINQON_PAY_KEY}\`,
    'Idempotency-Key': 'order-1001-attempt-1',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    amount: '15000',
    description: 'Order 1001',
    reference: '1001',
    return_url: 'https://shop.example.com/done',
  }),
});
const payment = await response.json();
if (!response.ok) throw new Error(\`\${payment.error.code}: \${payment.error.message}\`);
console.log(payment.checkout_url); // send your customer here`,

      java: `// Java 17 or newer. Save as CreatePayment.java and run: java CreatePayment.java
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

public class CreatePayment {
    public static void main(String[] args) throws Exception {
        // use a JSON library when the values come from users
        String body = """
            {"amount":"15000","description":"Order 1001","reference":"1001",
             "return_url":"https://shop.example.com/done"}
            """;
        HttpRequest request = HttpRequest.newBuilder(URI.create("${base}/v1/pay/payments"))
            .header("Authorization", "Bearer " + System.getenv("BLINQON_PAY_KEY"))
            .header("Idempotency-Key", "order-1001-attempt-1")
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body))
            .build();
        HttpResponse<String> response = HttpClient.newHttpClient()
            .send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() >= 300) {
            throw new IllegalStateException(response.statusCode() + " " + response.body());
        }
        System.out.println(response.body()); // read checkout_url and send your customer there
    }
}`,
    },

    // ------------------------------------------------------------ read a payment
    read: {
      curl: `curl ${base}/v1/pay/payments/PAYMENT_ID \\
  -H "Authorization: Bearer $BLINQON_PAY_KEY"`,

      php: `<?php
$paymentId = 'PAYMENT_ID';
$request = curl_init('${base}/v1/pay/payments/' . rawurlencode($paymentId));
curl_setopt_array($request, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . getenv('BLINQON_PAY_KEY')],
]);
$response = curl_exec($request);
$status = curl_getinfo($request, CURLINFO_HTTP_CODE);
if ($response === false || $status !== 200) {
    throw new RuntimeException("Could not read the payment ($status)");
}
$payment = json_decode($response, true);
echo $payment['status'], PHP_EOL;`,

      python: `import json
import os
import urllib.request

payment_id = "PAYMENT_ID"
request = urllib.request.Request(
    "${base}/v1/pay/payments/" + payment_id,
    headers={"Authorization": "Bearer " + os.environ["BLINQON_PAY_KEY"]},
)
with urllib.request.urlopen(request, timeout=30) as response:
    payment = json.load(response)

print(payment["status"])`,

      javascript: `// In the browser: ask YOUR server, which reads the payment with the API key.
async function orderStatus(orderId) {
  const response = await fetch('/my-server/order-status?order=' + encodeURIComponent(orderId));
  if (!response.ok) throw new Error('The status could not be read.');
  return (await response.json()).status;
}`,

      node: `const paymentId = 'PAYMENT_ID';
const response = await fetch(\`${base}/v1/pay/payments/\${encodeURIComponent(paymentId)}\`, {
  headers: { Authorization: \`Bearer \${process.env.BLINQON_PAY_KEY}\` },
});
const payment = await response.json();
if (!response.ok) throw new Error(\`\${payment.error.code}: \${payment.error.message}\`);
console.log(payment.status);`,

      java: `// Save as ReadPayment.java and run: java ReadPayment.java
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

public class ReadPayment {
    public static void main(String[] args) throws Exception {
        String paymentId = "PAYMENT_ID";
        HttpRequest request = HttpRequest.newBuilder(URI.create("${base}/v1/pay/payments/" + paymentId))
            .header("Authorization", "Bearer " + System.getenv("BLINQON_PAY_KEY"))
            .build();
        HttpResponse<String> response = HttpClient.newHttpClient()
            .send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IllegalStateException(response.statusCode() + " " + response.body());
        }
        System.out.println(response.body());
    }
}`,
    },

    // ------------------------------------------------------------ the balance
    balance: {
      curl: `curl ${base}/v1/pay/balance \\
  -H "Authorization: Bearer $BLINQON_PAY_KEY"`,

      php: `<?php
$request = curl_init('${base}/v1/pay/balance');
curl_setopt_array($request, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . getenv('BLINQON_PAY_KEY')],
]);
$response = curl_exec($request);
if ($response === false || curl_getinfo($request, CURLINFO_HTTP_CODE) !== 200) {
    throw new RuntimeException('Could not read the balance');
}
$balance = json_decode($response, true);
echo $balance['currency'], ' ', $balance['available'], PHP_EOL;`,

      python: `import json
import os
import urllib.request

request = urllib.request.Request(
    "${base}/v1/pay/balance",
    headers={"Authorization": "Bearer " + os.environ["BLINQON_PAY_KEY"]},
)
with urllib.request.urlopen(request, timeout=30) as response:
    balance = json.load(response)

print(balance["currency"], balance["available"])`,

      javascript: `// In the browser: ask YOUR server, and only show the balance to your own signed-in staff.
async function shopBalance() {
  const response = await fetch('/my-server/balance');
  if (!response.ok) throw new Error('The balance could not be read.');
  return response.json();
}`,

      node: `const response = await fetch('${base}/v1/pay/balance', {
  headers: { Authorization: \`Bearer \${process.env.BLINQON_PAY_KEY}\` },
});
const balance = await response.json();
if (!response.ok) throw new Error(\`\${balance.error.code}: \${balance.error.message}\`);
console.log(balance.currency, balance.available);`,

      java: `// Save as ReadBalance.java and run: java ReadBalance.java
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

public class ReadBalance {
    public static void main(String[] args) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("${base}/v1/pay/balance"))
            .header("Authorization", "Bearer " + System.getenv("BLINQON_PAY_KEY"))
            .build();
        HttpResponse<String> response = HttpClient.newHttpClient()
            .send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IllegalStateException(response.statusCode() + " " + response.body());
        }
        System.out.println(response.body());
    }
}`,
    },

    // ------------------------------------------------------------ receive an IPN
    ipn: {
      curl: `# cURL sends requests; it cannot receive an IPN.
# Choose PHP, Python, Node.js or Java for the receiving side.`,

      php: `<?php
// ipn.php: the address you save as your IPN address
$secret = getenv('BLINQON_PAY_IPN_SECRET');
$body = file_get_contents('php://input');           // the exact bytes that were signed
$header = $_SERVER['HTTP_WEBHOOK_SIGNATURE'] ?? '';

function isGenuine(string $header, string $body, string $secret): bool
{
    $time = null;
    $signatures = [];
    foreach (explode(',', $header) as $part) {
        [$name, $value] = array_pad(explode('=', trim($part), 2), 2, '');
        if ($name === 't') $time = $value;
        if ($name === 'v1') $signatures[] = $value;  // two while a secret is being replaced
    }
    if ($secret === '' || !ctype_digit((string) $time) || abs(time() - (int) $time) > 300) return false;
    $expected = hash_hmac('sha256', $time . '.' . $body, $secret);
    foreach ($signatures as $signature) {
        if (hash_equals($expected, $signature)) return true;
    }
    return false;
}

if (!isGenuine($header, $body, $secret)) {
    http_response_code(400);
    exit('bad signature');
}
$event = json_decode($body, true);
// 1. skip it if you have already handled $event['id']
// 2. read the payment with the API and check its status and amount
// 3. then deliver the order. Reply quickly: slow work belongs in a queue.
http_response_code(200);
echo 'ok';`,

      python: `# ipn.py: run with  python ipn.py  and put HTTPS in front of it
import hashlib
import hmac
import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SECRET = os.environ["BLINQON_PAY_IPN_SECRET"].encode()


def is_genuine(header: str, body: bytes) -> bool:
    parts = [part.strip().partition("=") for part in header.split(",")]
    sent_at = next((value for name, _, value in parts if name == "t"), "")
    if not sent_at.isdigit() or abs(time.time() - int(sent_at)) > 300:
        return False
    expected = hmac.new(SECRET, sent_at.encode() + b"." + body, hashlib.sha256).hexdigest()
    # there are two v1 values while a secret is being replaced
    return any(hmac.compare_digest(expected.encode(), value.encode())
               for name, _, value in parts if name == "v1")


class Ipn(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        if self.path != "/ipn" or length > 65536:
            self.send_error(404)
            return
        body = self.rfile.read(length)  # the exact bytes that were signed
        if not is_genuine(self.headers.get("Webhook-Signature", ""), body):
            self.send_error(400, "bad signature")
            return
        event = json.loads(body)
        # 1. skip it if you have already handled event["id"]
        # 2. read the payment with the API and check its status and amount
        # 3. then deliver the order. Reply quickly: slow work belongs in a queue.
        print(event["type"], event["data"]["payment_id"], flush=True)
        self.send_response(200)
        self.end_headers()


ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", 3000))), Ipn).serve_forever()`,

      javascript: `// A web page cannot receive an IPN, and must never hold your IPN secret.
// Receive it on your server: choose PHP, Python, Node.js or Java.`,

      node: `// ipn.mjs: run with  node ipn.mjs  and put HTTPS in front of it
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';

const secret = process.env.BLINQON_PAY_IPN_SECRET;
if (!secret) throw new Error('BLINQON_PAY_IPN_SECRET is not set');

function isGenuine(header, body) {
  const parts = header.split(',').map((part) => part.trim().split('='));
  const time = parts.find(([name]) => name === 't')?.[1] ?? '';
  if (!/^\\d+$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > 300) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(\`\${time}.\`).update(body).digest('hex'));
  // there are two v1 values while a secret is being replaced
  return parts.some(([name, value]) => name === 'v1' && value?.length === expected.length
    && timingSafeEqual(Buffer.from(value), expected));
}

createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/ipn') return res.writeHead(404).end();
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65536) return res.writeHead(413).end();
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks); // the exact bytes that were signed
  if (!isGenuine(req.headers['webhook-signature'] ?? '', body)) return res.writeHead(400).end('bad signature');
  const event = JSON.parse(body.toString('utf8'));
  // 1. skip it if you have already handled event.id
  // 2. read the payment with the API and check its status and amount
  // 3. then deliver the order. Reply quickly: slow work belongs in a queue.
  console.log(event.type, event.data.payment_id);
  res.writeHead(200).end('ok');
}).listen(Number(process.env.PORT ?? 3000), '127.0.0.1');`,

      java: `// Save as Ipn.java, run with  java Ipn.java  and put HTTPS in front of it
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

public class Ipn {
    static final String SECRET = System.getenv("BLINQON_PAY_IPN_SECRET");

    static boolean isGenuine(String header, byte[] body) throws Exception {
        if (header == null) return false;
        String time = null;
        for (String part : header.split(",")) {
            if (part.trim().startsWith("t=")) time = part.trim().substring(2);
        }
        if (time == null || !time.matches("\\\\d{1,12}")
                || Math.abs(System.currentTimeMillis() / 1000 - Long.parseLong(time)) > 300) return false;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        mac.update((time + ".").getBytes(StandardCharsets.UTF_8));
        byte[] expected = HexFormat.of().formatHex(mac.doFinal(body)).getBytes(StandardCharsets.UTF_8);
        // there are two v1 values while a secret is being replaced
        for (String part : header.split(",")) {
            if (part.trim().startsWith("v1=")
                    && MessageDigest.isEqual(expected, part.trim().substring(3).getBytes(StandardCharsets.UTF_8))) {
                return true;
            }
        }
        return false;
    }

    public static void main(String[] args) throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "3000"));
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        server.createContext("/ipn", exchange -> {
            int status = 400;
            try (exchange) {
                byte[] body = exchange.getRequestBody().readNBytes(65536); // the exact bytes that were signed
                if (isGenuine(exchange.getRequestHeaders().getFirst("Webhook-Signature"), body)) {
                    // 1. skip it if you have already handled the event id
                    // 2. read the payment with the API and check its status and amount
                    // 3. then deliver the order. Reply quickly: slow work belongs in a queue.
                    System.out.println(new String(body, StandardCharsets.UTF_8));
                    status = 200;
                }
                exchange.sendResponseHeaders(status, -1);
            } catch (Exception e) {
                e.printStackTrace();
            }
        });
        server.start();
    }
}`,
    },
  };
}
