// Amounts use hundredths of the selected currency. Rates use hundredths of a percent.
const monthsPerRateUnit = 120000n;
const moneyLimit = 100000000000000000n;
const round = (numerator, denominator) => (numerator + denominator / 2n) / denominator;

export function decimal(text, limit = moneyLimit) {
  const value = String(text).trim().replace(/[ \u00a0\u202f]/g, '').replace(',', '.');
  if (!/^\d{1,16}(\.\d{1,2})?$/.test(value)) throw Error('Введите число с точностью до двух знаков после запятой.');
  const [whole, fraction = ''] = value.split('.');
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (result > limit) throw Error('Превышен предел поля.');
  return result;
}

export function calculate(data) {
  const months = Number(data.months);
  if (!Number.isInteger(months) || months < 1 || months > 12000) throw Error('Срок должен составлять от 1 до 12 000 месяцев (1000 лет).');
  const amount = decimal(data.amount);
  if (!amount) throw Error('Начальная сумма должна быть больше нуля.');
  const rate = decimal(data.rate, 1000000n);
  if (data.mode === 'deposit') return deposit(amount, rate, months, data);
  let down = 0n;
  if (data.mode === 'with') {
    down = data.unit === '%' ? round(amount * decimal(data.down, 10000n), 10000n) : decimal(data.down);
    if (down >= amount) throw Error('Взнос должен быть меньше стоимости жилья.');
  }
  return mortgage(amount - down, rate, months);
}

function mortgage(principal, rate, months) {
  // Reduce the monthly growth fraction before raising it to a long term.
  let divisor = monthsPerRateUnit;
  let remainder = rate;
  while (remainder) [divisor, remainder] = [remainder, divisor % remainder];
  const base = monthsPerRateUnit / divisor;
  const monthlyRate = rate / divisor;
  const factor = base + monthlyRate;
  const end = factor ** BigInt(months);
  let term = base ** BigInt(months);
  const denominator = end - term;
  const interestDenominator = base * denominator;
  const payment = rate ? round(principal * monthlyRate * end, interestDenominator) : round(principal, BigInt(months));
  let balance = principal;
  let total = 0n;
  const rows = [];
  for (let month = 1; month <= months; month++) {
    // Round the exact annuity balance at each boundary. A rounded payment fed
    // back into a high-rate recurrence would amplify a one-cent error.
    const interest = rate ? round(principal * (end - term) * monthlyRate, interestDenominator) : 0n;
    term = term / base * factor;
    const next = rate ? round(principal * (end - term), denominator) : round(principal * BigInt(months - month), BigInt(months));
    const repaid = balance - next;
    rows.push([month, repaid + interest, repaid, interest, next]);
    total += repaid + interest;
    balance = next;
  }
  return { main: payment, details: [principal, total - principal, total], rows };
}

function deposit(amount, rate, months, data) {
  const addition = data.topup ? decimal(data.addition) : 0n;
  let balance = amount;
  let paid = 0n;
  let income = 0n;
  const rows = [];
  for (let month = 1; month <= months; month++) {
    const interest = round(balance * rate, monthsPerRateUnit);
    income += interest;
    if (data.reinvest) balance += interest;
    else paid += interest;
    balance += addition;
    rows.push([month, addition, interest, data.reinvest ? 0n : interest, balance]);
  }
  return { main: balance, details: [amount + addition * BigInt(months), income, paid], rows };
}
