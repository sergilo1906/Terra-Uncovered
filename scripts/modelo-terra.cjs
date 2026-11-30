// Calcula escenaris de benefici amb supòsits visibles. Les entrades no provenen de la beta.
const targets = [100, 250, 500, 1000, 2000, 5000];
const oneTimePrices = [4.99, 9.99, 14.99, 19.99];
const annualPrices = [9.99, 14.99, 19.99, 29.99];
const monthlyPrices = [2.99, 3.99];

const scenarios = {
  pesimista: { vat: .21, shopFee: .30, refunds: .07, fixed: 140, costPerSale: .85, costPerActiveMonth: .38, acquisition: 6, annualReplacements: .55 },
  central: { vat: .21, shopFee: .15, refunds: .03, fixed: 60, costPerSale: .55, costPerActiveMonth: .30, acquisition: 2, annualReplacements: .35 },
  optimista: { vat: .21, shopFee: .15, refunds: .01, fixed: 35, costPerSale: .30, costPerActiveMonth: .15, acquisition: .50, annualReplacements: .20 },
};

const rounded = (amount) => Number(amount.toFixed(2));
const customers = (contribution, fixed) => targets.map((target) => contribution > 0 ? Math.ceil((target + fixed) / contribution) : null);

function calculate(assumptions) {
  const { vat, shopFee, refunds, fixed, costPerSale, costPerActiveMonth, acquisition, annualReplacements } = assumptions;
  const net = (price) => price * (1 - refunds) / (1 + vat) * (1 - shopFee);
  const oneTime = oneTimePrices.map((price) => {
    const contribution = net(price) - costPerSale - acquisition;
    return { price, net: rounded(net(price)), contribution: rounded(contribution), customers: customers(contribution, fixed) };
  });
  const annual = annualPrices.map((price) => {
    // Repartim l'ingrés anual i el cost de substituir les baixes en dotze mesos.
    const contribution = (net(price) - acquisition * annualReplacements) / 12 - costPerActiveMonth;
    return { price, netPerYear: rounded(net(price)), contributionPerMonth: rounded(contribution), active: customers(contribution, fixed) };
  });
  const monthly = monthlyPrices.map((price) => {
    const monthlyReplacements = 1 - (1 - annualReplacements) ** (1 / 12);
    const contribution = net(price) - costPerActiveMonth - acquisition * monthlyReplacements;
    return { price, contribution: rounded(contribution), active: customers(contribution, fixed) };
  });
  return { assumptions, oneTime, annual, monthly };
}

if (require.main === module) {
  const selected = process.argv[2] ?? 'central';
  if (!Object.hasOwn(scenarios, selected)) {
    console.error('Elige pesimista, central u optimista.');
    process.exitCode = 1;
  } else console.log(JSON.stringify({ scenario: selected, targets, ...calculate(scenarios[selected]) }, null, 2));
}

module.exports = { calculate, scenarios, targets };
