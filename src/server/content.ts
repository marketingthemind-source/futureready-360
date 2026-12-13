// Seed educational content, plans and regulatory parameters.
// Educational content is general information only. Regulatory values are marked
// "pending_verification" until a compliance reviewer approves them against the cited source.

export const PLANS = [
  { id: 'foundation', name: 'Foundation', tagline: 'Private money tools and education for every employee', price: 400, min: 24900, sort: 1,
    features: ['Private financial dashboards', 'Budgeting tools', 'Financial goals', 'Debt tracking', 'FutureReady Academy', 'Employer administration dashboard'] },
  { id: 'plus', name: 'Financial Wellbeing Plus', tagline: 'Adds super, protection education and optional adviser access', price: 800, min: 49900, sort: 2,
    features: ['Everything in Foundation', 'Superannuation education and tracking', 'Approved retirement calculators (Phase 2)', 'FutureGuide assistant (Phase 3)', 'Personal protection education', 'Financial health checks', 'Optional professional adviser access'] },
  { id: 'retirement', name: 'Retirement Partner', tagline: 'For workforces planning transitions and retirement', price: 1500, min: 99900, sort: 3,
    features: ['Everything in Plus', 'Advanced approved retirement modelling (Phase 2)', 'Work Less, Live More simulator (Phase 2)', 'Five-year retirement preparation program (Phase 2)', 'Co-branded educational campaigns', 'Scheduled workplace webinars within defined limits', 'Advanced aggregate program reporting'] },
  { id: 'enterprise', name: 'Enterprise', tagline: 'Councils, associations, unions and national organisations', price: 0, min: 0, sort: 4, custom: true,
    features: ['Multi-location management', 'Custom branding', 'Single sign-on (Phase 4)', 'Dedicated onboarding', 'Enterprise security arrangements', 'Custom educational programs', 'Authorised HR integrations (Phase 4)', 'Dedicated customer support'] },
];

export const REG_PARAMS = [
  { key: 'sg_rate', label: 'Superannuation Guarantee rate', value: '12', unit: '%', effective_from: '2025-07-01', source_name: 'ATO: Super guarantee percentage', source_url: 'https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/super-guarantee', status: 'pending_verification' },
  { key: 'cc_cap', label: 'Concessional contributions cap', value: '30000', unit: 'AUD per year', effective_from: '2024-07-01', source_name: 'ATO: Contributions caps', source_url: 'https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/contributions-caps', status: 'pending_verification' },
  { key: 'ncc_cap', label: 'Non-concessional contributions cap', value: '120000', unit: 'AUD per year', effective_from: '2024-07-01', source_name: 'ATO: Contributions caps', source_url: 'https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/contributions-caps', status: 'pending_verification' },
  { key: 'preservation_age', label: 'Preservation age (born on or after 1 July 1964)', value: '60', unit: 'years', effective_from: '2024-07-01', source_name: 'ATO: Preservation age', source_url: 'https://www.ato.gov.au/individuals-and-families/super-for-individuals-and-families/super/withdrawing-and-using-your-super/preservation-age', status: 'pending_verification' },
  { key: 'contributions_tax', label: 'Tax on concessional contributions (most people)', value: '15', unit: '%', effective_from: '2007-07-01', source_name: 'ATO: Tax on super contributions', source_url: 'https://www.ato.gov.au/individuals-and-families/super-for-individuals-and-families/super/growing-and-keeping-track-of-your-super/caps-limits-and-tax-on-super-contributions', status: 'pending_verification' },
  { key: 'downsizer_age', label: 'Downsizer contribution minimum age', value: '55', unit: 'years', effective_from: '2023-01-01', source_name: 'ATO: Downsizer super contributions', source_url: 'https://www.ato.gov.au/individuals-and-families/super-for-individuals-and-families/super/growing-and-keeping-track-of-your-super/how-to-save-more-in-your-super/downsizer-super-contributions', status: 'pending_verification' },
];

type Lesson = { title: string; body: string; quiz?: { q: string; options: string[]; answer: number; why: string } };
type Course = { id: string; title: string; summary: string; stages: string[]; minutes: number; lessons: Lesson[] };

export const COURSES: Course[] = [
  { id: 'payslip', title: 'Understanding your payslip', summary: 'Gross pay, tax withheld, super and deductions, line by line.', stages: ['early', 'family', 'mid'], minutes: 8, lessons: [
    { title: 'Gross pay, net pay and tax withheld', body: 'Your gross pay is what you earn before anything is taken out. Your employer withholds tax and sends it to the ATO on your behalf, and what lands in your account is your net, or take-home, pay.\n\nYour payslip should also show your pay period, hourly rate or salary, any allowances or overtime, and your year-to-date totals. Employers must give you a payslip within one working day of paying you.\n\nIf something looks wrong, ask your payroll team first. The Fair Work Ombudsman has free information on payslip requirements.',
      quiz: { q: 'What is "net pay"?', options: ['Pay before tax', 'Pay after tax and deductions', 'Your employer super contribution'], answer: 1, why: 'Net pay is what you actually receive after tax and other deductions.' } },
    { title: 'Where super appears', body: 'Your employer must pay Superannuation Guarantee contributions into your super fund on top of your pay for most employees. Your payslip should show the amount and the fund it is paid into.\n\nYou can check what has actually arrived in your fund through your fund\'s app or through ATO online services in myGov. Checking a couple of times a year is a good habit.' },
  ]},
  { id: 'budgeting', title: 'Budgeting and cash flow', summary: 'A simple spending plan that fits your real life.', stages: ['early', 'family', 'mid', 'pre', 'retired'], minutes: 12, lessons: [
    { title: 'Start with what comes in', body: 'A budget is just a plan for your money. Start with your regular take-home pay and how often it arrives. Then add other household income.\n\nConvert everything to the same period (for example monthly) so you can compare. FutureReady 360 does this conversion for you when you pick a frequency.',
      quiz: { q: 'A $1,000 fortnightly pay is roughly how much per month?', options: ['$2,000', '$2,167', '$4,000'], answer: 1, why: '$1,000 × 26 fortnights ÷ 12 months ≈ $2,167.' } },
    { title: 'Plan for irregular bills', body: 'Car registration, insurance renewals and school costs often catch people out because they do not arrive every month. Add them to your budget with their real frequency (quarterly or annually) and set aside a little each pay so the money is there when the bill arrives.' },
  ]},
  { id: 'debt', title: 'Managing debt', summary: 'Snowball, avalanche and when to ask for help.', stages: ['early', 'family', 'mid'], minutes: 10, lessons: [
    { title: 'Snowball and avalanche', body: 'Both approaches pay at least the minimum on every debt, then direct any extra money to one debt at a time.\n\nThe snowball approach targets the smallest balance first, which gives quick wins. The avalanche approach targets the highest interest rate first, which usually costs less interest overall. The best approach is the one you can stick with.',
      quiz: { q: 'Which approach usually minimises total interest?', options: ['Snowball', 'Avalanche', 'They are always identical'], answer: 1, why: 'Paying the highest rate first reduces the interest that compounds.' } },
    { title: 'If repayments are hard', body: 'If you are struggling, contact your lender early and ask about hardship arrangements. Free, confidential help is available from financial counsellors through the National Debt Helpline on 1800 007 007 (ndh.org.au). Be wary of anyone charging fees to "fix" your debts.' },
  ]},
  { id: 'emergency', title: 'Building emergency savings', summary: 'A buffer for life\'s surprises, sized for you.', stages: ['early', 'family', 'mid'], minutes: 6, lessons: [
    { title: 'How big should a buffer be?', body: 'An emergency fund is money set aside for unexpected costs such as car repairs or time off work. A common guide is three months of essential expenses, but any amount helps. Start small, for example one week of expenses, and build from there without cutting back on essentials.' },
  ]},
  { id: 'first-home', title: 'Buying your first home', summary: 'Deposits, upfront costs and government schemes to research.', stages: ['early', 'family'], minutes: 12, lessons: [
    { title: 'More than the deposit', body: 'Upfront costs can include stamp duty (transfer duty), legal or conveyancing fees, building and pest inspections, loan fees and possibly lenders mortgage insurance. Each state and territory has its own duty rules and first home buyer concessions, so check your state revenue office for current information.' },
  ]},
  { id: 'mortgages', title: 'Understanding mortgages', summary: 'Rates, offset accounts, redraw and extra repayments.', stages: ['family', 'mid'], minutes: 10, lessons: [
    { title: 'Offset and redraw', body: 'An offset account is a transaction account linked to your loan: its balance reduces the loan amount that interest is charged on. A redraw facility lets you access extra repayments you have made. Features, fees and rules differ between lenders, so check your loan documents.' },
  ]},
  { id: 'super-basics', title: 'Understanding superannuation', summary: 'How super works, fees, investment options and insurance inside super.', stages: ['early', 'family', 'mid', 'pre'], minutes: 15, lessons: [
    { title: 'What super is for', body: 'Super is money set aside during your working life for retirement. Your employer pays Superannuation Guarantee contributions for most employees, and the money is invested by your fund. Generally you cannot access it until you reach your preservation age and meet a condition of release, such as retiring.\n\nYou can see the current SG rate and other figures, with their sources and effective dates, in the Super Centre reference table.',
      quiz: { q: 'Can you usually access super whenever you like?', options: ['Yes', 'No, only after meeting a condition of release'], answer: 1, why: 'Super is preserved until you meet a condition of release, such as retiring after preservation age.' } },
    { title: 'Fees and investment options', body: 'Funds charge administration and investment fees, which affect your balance over time. Most funds offer several investment options with different levels of risk. The ATO YourSuper comparison tool lets you compare MySuper products. FutureReady 360 does not recommend switching funds or options: if you are considering a change, a licensed adviser or your fund can help.' },
    { title: 'Insurance inside super', body: 'Many funds provide default life, total and permanent disability (TPD) and sometimes income protection insurance. Premiums are deducted from your balance. Check what cover you have before changing funds, as you may lose it. FutureReady 360 will never suggest cancelling cover.' },
  ]},
  { id: 'salary-sacrifice', title: 'Salary sacrifice', summary: 'Concessional contributions, caps and carry-forward.', stages: ['mid', 'pre'], minutes: 8, lessons: [
    { title: 'How salary sacrifice works', body: 'Salary sacrifice means asking your employer to pay part of your pre-tax salary into super. These are concessional contributions, generally taxed at 15% in the fund rather than your marginal rate. They count towards your concessional contributions cap, along with employer contributions. Unused cap amounts may be carried forward in some circumstances. Check current caps and rules with the ATO before acting.' },
  ]},
  { id: 'investing', title: 'Investing fundamentals', summary: 'Risk, return, diversification and time.', stages: ['early', 'family', 'mid'], minutes: 12, lessons: [
    { title: 'Risk and return', body: 'Investments that can grow more over the long term, such as shares, also tend to rise and fall more in the short term. Diversification means spreading money across different investments so one poor result has less impact. Your time frame matters: money you need soon is usually kept in lower-risk places. ASIC\'s Moneysmart website has free investing guides.' },
  ]},
  { id: 'protect-income', title: 'Protecting your income', summary: 'What happens if you cannot work for a while.', stages: ['family', 'mid'], minutes: 8, lessons: [
    { title: 'Your ability to earn', body: 'For many people, their ability to earn an income is their most valuable financial asset. Sick leave, savings, income protection insurance (inside or outside super) and government support can all play a part if you cannot work. Knowing what you already have is a useful first step.' },
  ]},
  { id: 'insurance', title: 'Understanding personal insurance', summary: 'Life, TPD, trauma and income protection explained.', stages: ['family', 'mid', 'pre'], minutes: 10, lessons: [
    { title: 'The four main types', body: 'Life cover pays a lump sum if you die or are diagnosed with a terminal illness. TPD pays if you are permanently unable to work. Trauma cover pays on diagnosis of specified conditions. Income protection replaces part of your income for a period if you cannot work due to illness or injury. Each policy has definitions, waiting periods and exclusions, so read the product disclosure statement.' },
  ]},
  { id: 'retirement-prep', title: 'Preparing for retirement', summary: 'Lifestyle, income sources and timing.', stages: ['mid', 'pre', 'retired'], minutes: 12, lessons: [
    { title: 'What will retirement cost you?', body: 'Start with the lifestyle you want and the expenses you expect. Common income sources include super, the Age Pension (subject to eligibility tests), savings, investments and part-time work. Tools that model retirement outcomes are coming to FutureReady 360 once their regulatory review is complete.' },
  ]},
  { id: 'ttr', title: 'Transition-to-retirement arrangements', summary: 'Working less while accessing some super.', stages: ['pre'], minutes: 8, lessons: [
    { title: 'What a TTR pension is', body: 'Once you reach preservation age you may be able to start a transition-to-retirement income stream while still working. Rules limit how much you can withdraw each year and how it is taxed. Whether it suits you depends on your circumstances; a licensed adviser can help. Being financially able to work fewer hours is separate from your employer agreeing to a flexible arrangement.' },
  ]},
  { id: 'centrelink', title: 'Understanding Centrelink', summary: 'Age Pension basics and other support.', stages: ['pre', 'retired'], minutes: 10, lessons: [
    { title: 'Age Pension basics', body: 'The Age Pension is paid by Services Australia to eligible people who meet age, residency, income and assets tests. Thresholds change regularly. For current figures, use Services Australia directly, or speak to a Financial Information Service (FIS) officer, a free service.' },
  ]},
  { id: 'estate', title: 'Estate planning fundamentals', summary: 'Wills, powers of attorney and super beneficiaries.', stages: ['family', 'mid', 'pre', 'retired'], minutes: 8, lessons: [
    { title: 'Why super needs its own nomination', body: 'Super is not automatically covered by your will. Most funds let you make a beneficiary nomination, and some nominations are binding while others guide the trustee. Check your nomination is current, especially after life changes.' },
  ]},
  { id: 'scams', title: 'Avoiding financial scams', summary: 'Spot the warning signs and protect yourself.', stages: ['early', 'family', 'mid', 'pre', 'retired'], minutes: 6, lessons: [
    { title: 'Warning signs', body: 'Be cautious of unexpected contact, pressure to act quickly, guaranteed high returns, or requests to move money or share passwords. FutureReady 360 will never ask for your online banking password. Check Scamwatch for current scams and report anything suspicious.',
      quiz: { q: 'Should you ever share your online banking password with a budgeting app?', options: ['Yes, if it looks official', 'No'], answer: 1, why: 'Legitimate services use secure, authorised data-sharing (such as Consumer Data Right), never your password.' } },
  ]},
];

export const ADVISER_ORGS = [
  { id: '00000000-0000-4000-a000-0000000000a1', name: 'Choose Wealth Financial Group', afsl: 'Demo AFSL 000000 (fictional)', affiliated: true,
    ownership: 'Choose Wealth Financial Group owns and operates FutureReady 360. If you choose Choose Wealth as your adviser, we benefit commercially. You are free to choose any other adviser, your super fund or a free service.',
    fee: 'Your first conversation is free. If you decide to proceed, any fee for personal advice is explained in writing and agreed with you before work begins. Personal advice is not included in your employer-funded benefit unless your employer has arranged it.' },
  { id: '00000000-0000-4000-a000-0000000000a2', name: 'Harbourline Advice Partners (demo)', afsl: 'Demo AFSL 111111 (fictional)', affiliated: false,
    ownership: 'Independent of Choose Wealth Financial Group. Listed as a fictional demonstration provider.',
    fee: 'Fees are explained and agreed before any paid engagement begins.' },
];
