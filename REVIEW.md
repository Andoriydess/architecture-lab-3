# Architecture review

> Заповнює студент. Не описуйте лише назву принципу: покажіть причинно-наслідковий зв'язок між кодом, ризиком і виправленням.

| # | Principle | Evidence (file:line) | Practical risk | Fix |
|---|---|---|---|---|
| 1 | Information hiding / explicit contracts | `src/checkout/CheckoutController.ts:3`, `:22-28` | Controller імпортує Stripe-тип і сам збирає `StripePayload` (`amount` у копійках, `metadata`). Підтримка другого provider змусить змінювати Checkout, тобто знання про provider витікає за межі Payments. | Ввести provider-neutral `PaymentRequest` у публічному API Payments. Checkout не знає, який provider використовується. |
| 2 | Low coupling | `src/orders/OrderService.ts:4`, `:8-12` | Orders залежить від конкретного `StripeClient`. Заміна або додавання provider вимагає правок в Orders, а тести Orders неможливо ізолювати від Stripe. | Orders викликає лише публічний контракт Payments (`authorize`), конкретний provider підставляється ззовні. |
| 3 | Dependency direction (cycle) | `src/payments/internal/StripeClient.ts:2`, `:20` разом із `src/orders/OrderService.ts:4` | Утворюється цикл Orders → Payments → Orders: Payments сам змінює стан замовлення (`markOrderPaid`). Щоб зрозуміти оплату, треба читати обидва модулі; зміна статусів Orders ламає Payments. | Payments лише повертає нормалізований статус. Стан замовлення змінює тільки Orders. Залежність односпрямована: Orders → Payments. |
| 4 | Ownership | `src/orders/OrderService.ts:16-26`, `src/inventory/StockRepository.ts:8-11` | Orders читає й записує stock напряму, а `updateAvailable` дозволяє записати будь-яке значення (навіть `< 0`). Інваріант `available ≥ 0` ніхто не захищає. Крім того, на кошику з двома позиціями перша вже списана, коли друга кидає помилку, тому залишки змінюються частково. | Inventory володіє stock і дає операцію `reserve`, яка резервує всі позиції або жодної. Прямий запис закрито. |
| 5 | Local reasoning | `src/shared/calculateTotal.ts:15` (мутація `line.lineTotal`), `:19-20` (читає `runtimeConfig`), `:21` (пише в `auditLog`) | Результат залежить від прихованого глобального стану. Тест мусить готувати globals, а виклик непомітно змінює дані запиту й додає запис у лог. | Передавати tax і discount аргументом, не мутувати вхід, повертати значення. Логування виконувати після обчислення, в оркестрації. |
| 6 | Design for change (дублювання знання) | `src/orders/mapPaymentStatus.ts:3-7`, `src/reports/mapPaymentStatus.ts:3-7`, `src/notifications/mapPaymentStatus.ts:3-7` | Три ідентичні копії mapping provider-статусів. Додавання `processing` або нового provider треба зробити у трьох місцях, і якщо забути одне, модулі розійдуться в трактуванні статусу. Усі три також імпортують `payments/internal`. | Одне місце в Payments, яке перетворює provider response на стабільний статус системи. |


## Change impact prediction (заповнити до реалізації change request)

**Requirement:** підтримати другий payment provider і новий нормалізований статус `processing`; Checkout API та поведінка наявних сценаріїв `paid` / `failed` не змінюються; provider-specific payload, response і status names не виходять за межі Payments.

**Expected files:**

- `src/payments/*`: новий публічний API (`index.ts`, контракт), adapter для Stripe і для другого provider, єдиний mapping статусів, `internal/StripeClient.ts` (прибрати залежність від Orders);
- `src/orders/OrderService.ts`: використовує публічний контракт Payments, прибирає Stripe-залежність;
- `src/checkout/CheckoutController.ts`: більше не будує `StripePayload`;
- видалення дублікатів `mapPaymentStatus.ts` у `orders`, `reports`, `notifications` та `orders/internal/orderMutations.ts`;
- нові тести для нормалізації статусів і для обох providers.

**Modules that should not change:**

- `inventory`: логіка залишків не залежить від provider (змінюється лише в межах окремого завдання про ownership);
- `database.ts`, `config.ts`: provider-agnostic;
- `calculateTotal`: розрахунок total не залежить від способу оплати;
- публічна відповідь Checkout (`orderId`, `status`, `total`, `paymentStatus`);
- наявні функціональні тести (мають проходити без змін).

## Actual impact (заповнити після реалізації)

**Actual files changed:**

**Difference from prediction and explanation:**
