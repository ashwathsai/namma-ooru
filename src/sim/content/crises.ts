import type { Fx, Tier, EconKey } from '../types';
/** Every option costs something. `cash` is a share of one year's revenue. `risk` is a chance of `bad` on top. */
export interface CrisisOption { label: string; text: string; days: number; fx: Fx; why: string; later?: { in: number; fx: Fx; why: string }; risk?: { p: number; fx: Fx; why: string } }
export interface CrisisDef { id: string; title: string; tiers: Tier[]; text: string; scene: 'flood' | 'storm' | 'heat' | 'protest' | 'none'; tag: 'flood' | 'drought' | 'cyclone' | 'heat' | 'money' | 'people' | 'crime' | 'health' | 'politics'; shield?: 'floodSafe' | 'heatSafe' | 'buffer'; hit: Fx; shock?: { key: EconKey; add: number; q: number }[]; late?: string; options: CrisisOption[]; w: number; ignored: Fx }
const all: Tier[] = ['village', 'city', 'state', 'union'], big: Tier[] = ['state', 'union'], bcs: Tier[] = ['city', 'state', 'union'], loc: Tier[] = ['village', 'city'];
export const CRISES: CrisisDef[] = [
  { id: 'flood', title: 'The water is at the second step', tiers: all, scene: 'flood', tag: 'flood', shield: 'floodSafe', w: 3, text: 'It has rained for 41 hours. The low colony is an island. The dam engineer needs an answer before dark: open the gates now and drown the farms, or hold and risk the wall.', hit: { svc: { homes: -5, roads: -4, health: -2 }, grp: { all: -2 } }, late: 'The rain gauge upstream stopped reporting nine hours ago.',
    options: [
      { label: 'Open the gates now', text: 'Farms go under so that streets do not.', days: 1, fx: { svc: { jobs: -5 }, grp: { farmers: -12, workers: 3 }, cash: -.006 }, why: 'You flooded the farms to save the streets' },
      { label: 'Hold the gates and evacuate', text: 'Boats, schools as shelters, every bus you have.', days: 3, fx: { cash: -.02, grp: { women: 5, elders: 5 }, svc: { schools: -2 } }, why: 'You emptied the low streets before the water came', risk: { p: .3, fx: { svc: { homes: -8, roads: -5 }, grp: { all: -7 } }, why: 'The wall gave way in one place' } },
      { label: 'Ask for outside rescue teams', text: 'Free of cost. You wait, and you owe a favour.', days: 1, fx: { influence: -10, svc: { homes: -4 }, grp: { all: -3 } }, why: 'Rescue came, but nine hours late' },
    ], ignored: { svc: { homes: -8, health: -4 }, grp: { all: -9 } } },
  { id: 'drought', title: 'The second year without rain', tiers: all, scene: 'heat', tag: 'drought', shield: 'buffer', w: 2, text: 'Cattle are being sold for the price of a phone. Farmers want loans cancelled, towns want the canal, and there is not enough water for both.', hit: { svc: { water: -6, jobs: -4 }, grp: { farmers: -4 }, econ: { inflation: .3 } }, late: 'Crop loss figures will arrive next quarter. They are always revised upward.',
    options: [
      { label: 'Canal water to towns, cash to farmers', text: 'Fields go dry; families are paid for it.', days: 2, fx: { cash: -.028, grp: { farmers: -4, workers: 4, traders: 2 } }, why: 'Towns got the canal; farmers got cash' },
      { label: 'Canal water to farms, ration the towns', text: 'Alternate-day taps for everyone, including you.', days: 1, fx: { svc: { water: -5 }, grp: { farmers: 8, women: -7, traders: -5 } }, why: 'You rationed the towns to save the crop' },
      { label: 'Cancel farm loans', text: 'Immediate relief. The banks carry the hole.', days: 1, fx: { cash: -.012, grp: { farmers: 10 }, econ: { bank: 9 } }, why: 'Loans were cancelled', later: { in: 4, fx: { econ: { bank: 5 }, grp: { farmers: -3 } }, why: 'Banks stopped giving new farm loans' } },
      { label: 'Open work sites near the ponds', text: 'Wages for digging. Slow, dusty, honest.', days: 3, fx: { cash: -.016, svc: { jobs: 3 }, grp: { workers: 4, farmers: -3 } }, why: 'Work sites kept families from leaving', later: { in: 4, fx: { svc: { water: 5 } }, why: 'The ponds dug in the drought filled up' } },
    ], ignored: { svc: { jobs: -5 }, grp: { farmers: -12, all: -3 } } },
  { id: 'cyclone', title: 'Landfall in thirty hours', tiers: all, scene: 'storm', tag: 'cyclone', shield: 'floodSafe', w: 2, text: 'The forecast cone covers your coast and two of its neighbours. If you evacuate and it turns, they will laugh at you for a year.', hit: { svc: { power: -5, homes: -3 } }, late: 'The storm track is uncertain by 90 km.',
    options: [
      { label: 'Evacuate everyone now', text: 'Shut ports, schools, factories. Move people by force if needed.', days: 3, fx: { cash: -.022, svc: { jobs: -3 }, grp: { traders: -5 } }, why: 'You moved everyone before landfall', risk: { p: .3, fx: { grp: { all: -5 } }, why: 'The cyclone turned away and people called it panic' } },
      { label: 'Evacuate only the first two streets', text: 'Cheaper. The third street is the question.', days: 2, fx: { cash: -.009, grp: { women: -2 } }, why: 'You evacuated the first two streets', risk: { p: .45, fx: { svc: { homes: -7, health: -4 }, grp: { all: -9 } }, why: 'The third street flooded' } },
      { label: 'Put power crews and generators first', text: 'Homes will break, but hospitals will not go dark.', days: 1, fx: { cash: -.012, svc: { power: 5, homes: -5 }, grp: { workers: -5 } }, why: 'Power returned in a day; homes did not' },
      { label: 'Ask fishermen and volunteers to clear the shore', text: 'Free, brave, and they are not trained for this.', days: 3, fx: { influence: -8, grp: { all: 1 }, svc: { homes: -3 } }, why: 'Volunteers cleared the shore', risk: { p: .3, fx: { svc: { health: -3 }, grp: { all: -6 }, integrity: -3 }, why: 'Four volunteers did not come back' } },
    ], ignored: { svc: { homes: -8, power: -6 }, grp: { all: -10 } } },
  { id: 'heatwave', title: 'Red alert: 48 degrees', tiers: all, scene: 'heat', tag: 'heat', shield: 'heatSafe', w: 2, text: 'The hospital has run out of ice. Builders have deadlines, schools have exams, and power demand will break the grid by three.', hit: { svc: { health: -4, power: -4 } }, late: 'Heat deaths are being recorded as "natural causes".',
    options: [
      { label: 'Stop outdoor work from 11 to 4', text: 'Lives first. Daily wages second.', days: 1, fx: { svc: { jobs: -4 }, grp: { workers: -3, traders: -5, elders: 3 }, econ: { growth: -.1 } }, why: 'You stopped work in the worst hours' },
      { label: 'Pay workers to rest', text: 'The right thing, priced correctly.', days: 1, fx: { cash: -.018, grp: { workers: 7 } }, why: 'Workers were paid to rest' },
      { label: 'Cut factory power to save homes', text: 'Fans on, machines off.', days: 1, fx: { svc: { jobs: -4 }, grp: { traders: -8, women: 4, elders: 4 } }, why: 'Factories went dark so homes did not' },
    ], ignored: { svc: { health: -6 }, grp: { workers: -8, elders: -8 } } },
  { id: 'fevers', title: 'An unknown fever, eleven streets', tiers: all, scene: 'none', tag: 'health', w: 2, text: 'Tests take four days. Rumours take four minutes. The market association wants no announcement before the festival.', hit: { svc: { health: -5 } }, late: 'Confirmed cases are four days old by the time you read them.',
    options: [
      { label: 'Announce it and close the market', text: 'Honest and expensive.', days: 2, fx: { cash: -.012, svc: { jobs: -4 }, grp: { traders: -8, elders: 5 }, integrity: 3 }, why: 'You told people early and closed the market' },
      { label: 'Trace quietly, announce after the festival', text: 'The traders thank you. The virus also thanks you.', days: 2, fx: { grp: { traders: 5 }, integrity: -5 }, why: 'You delayed the announcement', risk: { p: .55, fx: { svc: { health: -7 }, grp: { all: -9 }, press: 5 }, why: 'The fever spread and the delay came out' } },
      { label: 'Turn schools into wards', text: 'Beds tonight. Classes lost for months.', days: 1, fx: { cash: -.008, svc: { health: 4, schools: -7 }, grp: { youth: -5 } }, why: 'Schools became fever wards' },
    ], ignored: { svc: { health: -9 }, grp: { all: -9 } } },
  { id: 'oil', title: 'Oil jumps by half in nine days', tiers: big, scene: 'none', tag: 'money', shield: 'buffer', w: 2.4, text: 'A war you have no vote in has closed a strait you have never seen. Every lorry, pump and gas cylinder in the country is about to cost more.', shock: [{ key: 'oil', add: 38, q: 5 }, { key: 'usd', add: 3, q: 4 }], hit: { econ: { inflation: .5 }, grp: { traders: -3, workers: -2 } }, late: 'The import bill is reported two months late.',
    options: [
      { label: 'Pass the price on', text: 'The pump price rises tonight. The budget survives.', days: 1, fx: { econ: { inflation: .7 }, grp: { workers: -8, traders: -7, farmers: -5 } }, why: 'Pump prices rose overnight' },
      { label: 'Absorb it in the budget', text: 'Nobody feels it, except next year.', days: 1, fx: { cash: -.045, grp: { workers: 3, traders: 3 } }, why: 'The budget swallowed the oil bill', later: { in: 4, fx: { cash: -.015 }, why: 'Fuel companies claimed their unpaid losses' } },
      { label: 'Ration fuel: odd and even days', text: 'Fair, visible, hated by everyone equally.', days: 2, fx: { svc: { jobs: -4 }, grp: { all: -4 }, econ: { usd: -1.2, growth: -.3 } }, why: 'Fuel was rationed' },
      { label: 'Help only buses, tractors and cooking gas', text: 'Careful targeting. The rest pay in full.', days: 3, fx: { cash: -.02, grp: { farmers: 3, women: 3, traders: -7 }, econ: { inflation: .35 } }, why: 'Only buses, tractors and kitchens were protected' },
    ], ignored: { econ: { inflation: .9 }, grp: { all: -7 } } },
  { id: 'rupee', title: 'The rupee falls every day for two weeks', tiers: ['union'], scene: 'none', tag: 'money', w: 1.6, text: 'Foreign funds are leaving. Importers are hoarding dollars. The RBI Governor asks what you will do about the deficit, and reminds you politely that interest rates are not your decision.', shock: [{ key: 'usd', add: 8, q: 6 }, { key: 'reserves', add: -45, q: 4 }], hit: { econ: { inflation: .3 } }, late: 'Reserve data is a week old. The market is not.',
    options: [
      { label: 'Announce spending cuts tonight', text: 'Markets calm. Ministries scream.', days: 1, fx: { svc: { roads: -3, homes: -3, jobs: -2 }, grp: { workers: -5 }, econ: { usd: -4, yield: -.15 }, mood: -4 }, why: 'Spending cuts steadied the rupee' },
      { label: 'Tax gold and luxury imports', text: 'Cuts the dollar bill. Smugglers cheer.', days: 1, fx: { cash: .006, econ: { usd: -2 }, grp: { traders: -8, women: -3 } }, why: 'Luxury imports were taxed', later: { in: 3, fx: { svc: { safety: -3 } }, why: 'Gold smuggling grew' } },
      { label: 'Seek a currency swap from a friend', text: 'Dollars now, a favour later.', days: 3, fx: { influence: -14, econ: { reserves: 30, usd: -2.5 } }, why: 'A currency swap refilled the reserves', later: { in: 6, fx: { econ: { reserves: -22 } }, why: 'The currency swap was repaid' } },
      { label: 'Let it fall', text: 'Exports gain. Petrol does not.', days: 0, fx: { econ: { inflation: .6, growth: .3 }, grp: { all: -4 } }, why: 'You let the rupee find its level' },
    ], ignored: { econ: { usd: 5, inflation: .8 }, grp: { all: -5 } } },
  { id: 'bankrun', title: 'A queue outside the bank at 5 a.m.', tiers: bcs, scene: 'protest', tag: 'money', w: 2, text: 'A message says the bank will close on Monday. The message is false. By Monday it will be true.', shock: [{ key: 'bank', add: 22, q: 4 }], hit: { grp: { elders: -4, traders: -4 } }, late: 'The bank\'s last audited accounts are seven months old.',
    options: [
      { label: 'Guarantee every deposit', text: 'The queue goes home. The bill comes to you.', days: 1, fx: { cash: -.05, grp: { elders: 8, traders: 4 }, econ: { bank: -14 } }, why: 'You guaranteed all deposits', later: { in: 5, fx: { econ: { bank: 6 } }, why: 'Banks took bigger risks behind your guarantee' } },
      { label: 'Freeze withdrawals for 30 days', text: 'Saves the bank. Ruins the month.', days: 1, fx: { grp: { elders: -11, traders: -9, workers: -4 }, econ: { bank: -9 } }, why: 'Withdrawals were frozen' },
      { label: 'Force a merger with a stronger bank', text: 'Costs little. The stronger bank becomes weaker.', days: 3, fx: { influence: -10, econ: { bank: -5, growth: -.2 }, grp: { workers: -4 } }, why: 'The weak bank was merged into a strong one' },
      { label: 'Let it fail, protect small savers', text: 'Everyone under ₹5 lakh is paid. The rest are not.', days: 2, fx: { cash: -.014, grp: { traders: -10, elders: -3 }, econ: { bank: 5 }, integrity: 3 }, why: 'The bank failed; small savers were paid' },
    ], ignored: { econ: { bank: 16, growth: -.5 }, grp: { all: -8 } } },
  { id: 'strike', title: 'The buses stop at midnight', tiers: bcs, scene: 'protest', tag: 'people', w: 2, text: 'Transport, sanitation and power staff have gone out together. They want the pension that was cancelled nineteen years ago. Actuaries say it costs a school a day, for ever.', hit: { svc: { roads: -3, nature: -2 } },
    options: [
      { label: 'Agree to the pension', text: 'Peace by morning. A hole for thirty years.', days: 1, fx: { grp: { workers: 10, elders: 5 }, cash: -.012 }, why: 'You restored the old pension', later: { in: 4, fx: { cash: -.022 }, why: 'The pension bill arrived' } },
      { label: 'Use the essential services law', text: 'Buses run by noon with police on the step.', days: 1, fx: { grp: { workers: -14, traders: 5 }, svc: { safety: -2 } }, why: 'You broke the strike by law' },
      { label: 'Sit with them until it ends', text: 'Nineteen hours of tea and arithmetic.', days: 4, fx: { cash: -.009, grp: { workers: 3, traders: -3 } }, why: 'You negotiated through the night' },
    ], ignored: { svc: { roads: -5, nature: -5, power: -3 }, grp: { all: -8 } } },
  { id: 'march', title: 'Forty thousand farmers at the gate', tiers: all, scene: 'protest', tag: 'people', w: 2, text: 'They have brought rice, mats and tractors, and they are not planning to leave by the weekend.', hit: { grp: { farmers: -5 } },
    options: [
      { label: 'Walk out and sit with them', text: 'No microphones. You may be shouted at for hours.', days: 3, fx: { grp: { farmers: 7, traders: -3 }, influence: -4 }, why: 'You sat with the farmers' },
      { label: 'Accept the price demand', text: 'They go home winners. Food costs more.', days: 1, fx: { cash: -.024, grp: { farmers: 12, workers: -3 }, econ: { inflation: .3 } }, why: 'You accepted the farmers\' price' },
      { label: 'Clear the road by dawn', text: 'Water cannon and barricades.', days: 1, fx: { grp: { farmers: -16, youth: -6, traders: 6 }, svc: { safety: -3 }, integrity: -5 }, why: 'You cleared the farmers by force', risk: { p: .4, fx: { grp: { all: -8 }, press: 6 }, why: 'A protester died' } },
    ], ignored: { grp: { farmers: -12, all: -3 }, svc: { roads: -3 } } },
  { id: 'bridge', title: 'The bridge fell during the wedding season', tiers: all, scene: 'none', tag: 'crime', w: 1.6, text: 'It was inspected last month. The inspector is related to the contractor. The contractor is related to somebody you need.', hit: { svc: { roads: -6, safety: -2 }, grp: { all: -3 } }, late: 'The inspection file is "being located".',
    options: [
      { label: 'Arrest the contractor and publish the file', text: 'Including the page with your party\'s name.', days: 2, fx: { integrity: 8, standing: -12, influence: -8, mood: -4 }, why: 'You published the bridge file, party names and all' },
      { label: 'Order an inquiry', text: 'A retired judge, six months, a thick report.', days: 1, fx: { cash: -.002, grp: { all: -4 }, integrity: -3 }, why: 'An inquiry was ordered. People know what that means' },
      { label: 'Check every bridge, close the bad ones', text: 'Forty closures. Long detours.', days: 3, fx: { cash: -.018, svc: { roads: -4 }, grp: { traders: -6, elders: 3 } }, why: 'You closed forty unsafe bridges', later: { in: 4, fx: { svc: { roads: 7, safety: 3 } }, why: 'The closed bridges reopened, repaired' } },
    ], ignored: { grp: { all: -9 }, integrity: -6 } },
  { id: 'hooch', title: 'Twenty-three dead from bad liquor', tiers: all, scene: 'none', tag: 'crime', w: 1.3, text: 'Everyone knew the shed. Everyone knew who took the weekly envelope from it.', hit: { svc: { safety: -5, health: -2 }, grp: { women: -5 } },
    options: [
      { label: 'Suspend the whole police station', text: 'The honest ones too. Nights will be unguarded.', days: 1, fx: { svc: { safety: -4 }, grp: { women: 6 }, integrity: 3 }, why: 'You suspended the entire station' },
      { label: 'Compensate the families', text: 'Quick, humane, and it answers nothing.', days: 1, fx: { cash: -.004, grp: { workers: 3, women: -4 } }, why: 'Families were paid, nobody was named' },
      { label: 'Ban all liquor sales', text: 'Women cheer. A fifth of your revenue leaves. The sheds multiply.', days: 1, fx: { cash: -.03, grp: { women: 10, workers: -6 } }, why: 'You banned liquor sales', later: { in: 4, fx: { svc: { safety: -5 } }, why: 'Illegal liquor replaced legal liquor' } },
    ], ignored: { svc: { safety: -4 }, grp: { women: -11 } } },
  { id: 'cyber', title: 'Every screen shows the same red message', tiers: bcs, scene: 'none', tag: 'crime', w: 1.3, text: 'Birth records, ration lists, land titles, all locked. They want ₹40 crore by Friday. The last backup is from March.', hit: { svc: { safety: -3, health: -3 } }, late: 'Nobody can tell you what was copied.',
    options: [
      { label: 'Pay quietly', text: 'Probably works. Probably returns.', days: 1, fx: { cash: -.01, integrity: -6 }, why: 'You paid the hackers', risk: { p: .4, fx: { cash: -.006, press: 6, grp: { all: -5 } }, why: 'The payment leaked and they asked again' } },
      { label: 'Refuse and rebuild by hand', text: 'Volunteers, clerks, paper, ten weeks of queues.', days: 4, fx: { grp: { all: -4, elders: -5 }, svc: { health: -2 }, integrity: 3 }, why: 'You refused to pay and rebuilt the records' },
      { label: 'Give away last week\'s rations unverified', text: 'Nobody goes hungry. Some people eat twice.', days: 1, fx: { cash: -.013, grp: { women: 5 }, leak: .015 }, why: 'Rations were given without checking' },
    ], ignored: { grp: { all: -8 }, svc: { safety: -4 } } },
  { id: 'mealpoison', title: '61 children sick after lunch', tiers: all, scene: 'none', tag: 'health', w: 1.5, text: 'The oil came in a drum that had held something else. The supplier has fed your party\'s rallies for ten years, free.', hit: { svc: { schools: -4, health: -2 }, grp: { women: -5 } },
    options: [
      { label: 'Jail the supplier, stop meals for a week', text: 'Right, and 9,000 children go hungry.', days: 2, fx: { standing: -7, svc: { schools: -4 }, grp: { women: 2 }, integrity: 5 }, why: 'The supplier was jailed and meals stopped' },
      { label: 'Give the kitchens to mothers\' groups', text: 'Slower and dearer. They eat it first.', days: 3, fx: { cash: -.009, grp: { women: 7, traders: -3 } }, why: 'Mothers\' groups took over the kitchens', later: { in: 3, fx: { svc: { schools: 5, health: 2 } }, why: 'Kitchens run by mothers fed children better' } },
      { label: 'Blame the cook', text: 'She earns ₹3,000 a month and has no lawyer.', days: 0, fx: { integrity: -9, grp: { workers: -4, women: -4 } }, why: 'You let the cook take the blame', risk: { p: .5, fx: { press: 8, grp: { all: -7 } }, why: 'A reporter found the oil drum' } },
    ], ignored: { grp: { women: -12, all: -3 }, svc: { schools: -5 } } },
  { id: 'gridfall', title: 'Nine districts go dark', tiers: big, scene: 'none', tag: 'money', shield: 'buffer', w: 1.6, text: 'The power company owes the generators for eleven months. They have switched off, politely, with a letter.', hit: { svc: { power: -9, jobs: -2 } },
    options: [
      { label: 'Pay the dues now', text: 'Lights by evening. Something else goes unpaid.', days: 1, fx: { cash: -.04, svc: { power: 6 }, grp: { traders: 3 } }, why: 'You paid the power dues' },
      { label: 'Raise the tariff', text: 'The only answer that lasts.', days: 1, fx: { cash: .012, svc: { power: 5 }, grp: { workers: -8, farmers: -8, traders: -4 } }, why: 'Power tariffs went up' },
      { label: 'Rotate the cuts, publish the timetable', text: 'Four dark hours each, known in advance.', days: 2, fx: { svc: { jobs: -4 }, grp: { all: -3 }, integrity: 2 }, why: 'Cuts were rotated by a public timetable' },
    ], ignored: { svc: { power: -8, jobs: -5 }, grp: { all: -9 } } },
  { id: 'slide', title: 'The hill came down on the quarry road', tiers: all, scene: 'storm', tag: 'flood', shield: 'floodSafe', w: 1.4, text: 'The quarry was licensed for four acres and cut nineteen. The owner has already sent a cheque for the victims, with a photographer.', hit: { svc: { nature: -5, roads: -3, homes: -2 } },
    options: [
      { label: 'Close every hill quarry', text: 'And the stone for every road and house you promised.', days: 1, fx: { svc: { nature: 6, homes: -4, roads: -4, jobs: -4 }, grp: { workers: -5 } }, why: 'All hill quarries were closed' },
      { label: 'Close this one, inspect the rest', text: 'Reasonable. Some inspectors are also reasonable.', days: 2, fx: { cash: -.003, grp: { all: -2 }, svc: { nature: 2 } }, why: 'One quarry closed, the rest inspected', risk: { p: .35, fx: { svc: { nature: -5, homes: -3 }, grp: { all: -6 } }, why: 'A quarry that passed inspection collapsed' } },
      { label: 'Move the families off the slope', text: 'Safe ground, far from their work.', days: 3, fx: { cash: -.018, svc: { homes: 3 }, grp: { workers: -5, women: 3 } }, why: 'Families were moved off the slope' },
    ], ignored: { svc: { nature: -5, homes: -4 }, grp: { all: -8 } } },
  { id: 'officer', title: 'They ran over the officer who stopped the lorry', tiers: all, scene: 'none', tag: 'crime', w: 1.5, text: 'She is alive. She has a name for you, and it is a name you have shaken hands with.', hit: { svc: { safety: -4, nature: -3 } },
    options: [
      { label: 'Arrest the man she named', text: 'He controls votes in three areas.', days: 2, fx: { integrity: 8, standing: -8, mood: -5, svc: { safety: 5, nature: 3 } }, why: 'You arrested the sand boss she named' },
      { label: 'Arrest the driver', text: 'True, small and safe.', days: 1, fx: { integrity: -6, grp: { youth: -4, women: -4 } }, why: 'Only the driver was arrested' },
      { label: 'Station armed guards on the river', text: 'The mining moves one river east.', days: 1, fx: { cash: -.008, svc: { nature: 3, safety: 1 }, grp: { workers: -4 } }, why: 'Armed guards were posted on the river' },
    ], ignored: { integrity: -7, svc: { safety: -5 }, grp: { all: -5 } } },
  { id: 'overdraft', title: 'There is no money for salaries', tiers: all, scene: 'protest', tag: 'money', w: 0, text: 'The treasury account is past its limit. Eleven days until pay-day. The bank has stopped picking up the phone.', hit: { mood: -4 }, late: 'Three departments have not reported what they owe.',
    options: [
      { label: 'Pay half salaries', text: 'Honest arithmetic. A furious queue.', days: 1, fx: { cash: .06, grp: { workers: -14, elders: -5 }, svc: { schools: -3, health: -3 } }, why: 'You paid half salaries' },
      { label: 'Accept a rescue with conditions', text: 'Money arrives with an officer who signs above you.', days: 2, fx: { cash: .11, influence: -16, svc: { homes: -4, jobs: -4 }, grp: { all: -4 } }, why: 'You took a rescue with strings' },
      { label: 'Sell public land', text: 'Once. It can only be sold once.', days: 2, fx: { cash: .1, svc: { nature: -5, homes: -4 }, grp: { youth: -5 }, leak: .02 }, why: 'Public land was sold to pay salaries' },
      { label: 'Freeze all new works', text: 'Half-built roads everywhere, but salaries are paid.', days: 1, fx: { cash: .07, svc: { roads: -7, homes: -4, water: -3 }, grp: { traders: -8 } }, why: 'All new works were frozen' },
    ], ignored: { grp: { workers: -14, all: -5 }, svc: { health: -5, schools: -5 }, cash: .03 } },
  { id: 'tape', title: 'Your voice is on every phone', tiers: all, scene: 'none', tag: 'politics', w: 1.3, text: 'A private call, edited. You did say those words. You did not say them in that order.', hit: { grp: { all: -4 }, press: 4 },
    options: [
      { label: 'Release the full recording', text: 'It clears you of this. It embarrasses you about something else.', days: 1, fx: { integrity: 4, standing: -8, grp: { all: 2 } }, why: 'You released the full tape' },
      { label: 'Say nothing', text: 'It fades in a month. Some of it stays.', days: 0, fx: { grp: { all: -4 }, integrity: -3 }, why: 'You stayed silent about the tape' },
      { label: 'Sue for defamation', text: 'Strong. Slow. They get to question you under oath.', days: 2, fx: { influence: -6, press: 5, grp: { all: -1 } }, why: 'You took the tape to court' },
    ], ignored: { grp: { all: -6 }, integrity: -5 } },
  { id: 'riverrow', title: 'Two districts, one river', tiers: big, scene: 'protest', tag: 'people', w: 1.4, text: 'Upstream has closed a gate. Downstream has blocked a highway. Both have maps, songs and a martyr.', hit: { svc: { water: -4 }, grp: { farmers: -4 } }, late: 'Upstream and downstream gauges disagree by 40%.',
    options: [
      { label: 'Share the shortage by formula', text: 'Mathematically fair. Emotionally useless.', days: 2, fx: { grp: { farmers: -6, all: -1 }, integrity: 4 }, why: 'The shortage was shared by formula' },
      { label: 'Build a link canal', text: 'A promise measured in decades and crores.', days: 1, fx: { cash: -.03, grp: { farmers: 5 }, svc: { nature: -4 } }, why: 'You promised a link canal', later: { in: 6, fx: { svc: { water: 7, nature: -2 } }, why: 'The link canal carried water' } },
      { label: 'Send it to a tribunal', text: 'Not your problem until the next election, or the one after.', days: 0, fx: { grp: { farmers: -5, youth: -3 }, influence: -3 }, why: 'The river dispute went to a tribunal' },
    ], ignored: { grp: { farmers: -11 }, svc: { safety: -4, water: -3 } } },
  { id: 'fire', title: 'The market burned in forty minutes', tiers: loc, scene: 'storm', tag: 'people', w: 1.6, text: '180 stalls, one hydrant, no water in it. A builder has already called about the empty land.', hit: { svc: { jobs: -5, safety: -3 }, grp: { traders: -5 } },
    options: [
      { label: 'Rebuild it for the same traders', text: 'With wide lanes and hydrants, so fewer stalls fit.', days: 2, fx: { cash: -.024, grp: { traders: 6, women: -2 } }, why: 'The market was rebuilt for its traders', later: { in: 3, fx: { svc: { jobs: 5, safety: 2 } }, why: 'The rebuilt market opened' } },
      { label: 'Lease the land to the builder', text: 'A mall, a rent cheque, and 180 families asking where they go.', days: 1, fx: { cash: .03, grp: { traders: -13, workers: -6 }, integrity: -4 }, why: 'The burned market was leased to a builder' },
      { label: 'Let them trade on the main road', text: 'They eat tomorrow. Nothing moves on that road for a year.', days: 1, fx: { svc: { roads: -6 }, grp: { traders: 6, workers: -4 } }, why: 'Traders moved onto the main road' },
    ], ignored: { grp: { traders: -13 }, svc: { jobs: -5 } } },
  { id: 'prices', title: 'Onions cost more than petrol', tiers: big, scene: 'protest', tag: 'money', shield: 'buffer', w: 1.7, text: 'Governments have fallen over this vegetable. Traders say shortage. Farmers say they got ₹4 a kilo.', shock: [{ key: 'inflation', add: 1.2, q: 3 }], hit: { grp: { women: -5, workers: -4 } }, late: 'Official prices lag the market by six weeks.',
    options: [
      { label: 'Ban exports', text: 'Cheaper by Sunday. Farmers lose the only good month they had.', days: 1, fx: { grp: { women: 5, farmers: -11 }, econ: { inflation: -.6, usd: .8 } }, why: 'Exports were banned to cool prices' },
      { label: 'Raid the hoarders', text: 'Good television. Some of them fund your allies.', days: 2, fx: { grp: { traders: -9, women: 4 }, mood: -4, econ: { inflation: -.4 } }, why: 'Hoarders were raided' },
      { label: 'Sell at a loss from vans', text: 'Queues at every corner with your face on the van.', days: 2, fx: { cash: -.016, grp: { women: 5, workers: 3, traders: -3 } }, why: 'Subsidised vans sold food' },
      { label: 'Wait for the new crop', text: 'Economists agree. Economists are not elected.', days: 0, fx: { grp: { women: -7, workers: -5 }, integrity: 1 }, why: 'You waited for the new harvest' },
    ], ignored: { grp: { all: -8 }, econ: { inflation: .4 } } },
];
export const crisisById = (id: string): CrisisDef => { const c = CRISES.find(x => x.id === id); if (!c) throw new Error('Unknown crisis ' + id); return c; };
