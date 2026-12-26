/**
 * REAL INDIA: reference only. Never imported by src/sim (tests/sim/separation.test.ts enforces this).
 * Every table names its source and the date it was read. Office-holders change: re-check before relying on them.
 */
export const CHECKED_ON = '26 December 2026';

export interface Source { id: string; label: string; url: string; revision?: string }
export const SOURCES: Source[] = [
  { id: 'cm', label: 'Wikipedia, "Chief minister (India)", current list', url: 'https://en.wikipedia.org/w/index.php?oldid=1393263081', revision: '1393263081' },
  { id: 'gov', label: 'Wikipedia, "Governor (India)", list of incumbent governors', url: 'https://en.wikipedia.org/w/index.php?oldid=1391067259', revision: '1391067259' },
  { id: 'ls', label: 'Wikipedia, "18th Lok Sabha", party-wise distribution of seats', url: 'https://en.wikipedia.org/w/index.php?oldid=1392865165', revision: '1392865165' },
  { id: 'off', label: 'Wikipedia, "List of office-holders in the Government of India"', url: 'https://en.wikipedia.org/wiki/List_of_office-holders_in_the_Government_of_India' },
  { id: 'np', label: 'Wikipedia, "List of political parties in India", national parties', url: 'https://en.wikipedia.org/w/index.php?oldid=1392046301', revision: '1392046301' },
  { id: 'a107', label: 'Wikipedia, "One Hundred and Seventh Amendment of the Constitution of India"', url: 'https://en.wikipedia.org/w/index.php?oldid=1393237564', revision: '1393237564' },
  { id: 'a107g', label: 'Gazette of India, 107th Amendment Act, 12 December 2026 (linked from the page above; not opened by us)', url: 'https://egazette.gov.in/WriteReadData/2026/278682.pdf' },
  { id: 'rbi', label: 'Drishti IAS, "RBI Monetary Policy Review December 2026", 5 December 2026', url: 'https://www.drishtiias.com/daily-updates/daily-news-analysis/rbi-monetary-policy-review-december-2026' },
];

/** [office, holder, in office since] */
export const UNION: [string, string, string][] = [
  ['President of India', 'Droupadi Murmu', '25 July 2022'],
  ['Vice President and Chairman, Rajya Sabha', 'C. P. Radhakrishnan', '12 September 2025'],
  ['Prime Minister', 'Narendra Modi', '26 May 2014'],
  ['Finance Minister', 'Nirmala Sitharaman', '30 May 2019'],
  ['Speaker, Lok Sabha', 'Om Birla', '19 June 2019'],
  ['Leader of the Opposition, Lok Sabha', 'Rahul Gandhi', 'date not shown in source'],
  ['Chief Justice of India', 'Surya Kant', '24 November 2025'],
  ['Chief Election Commissioner', 'Gyanesh Kumar', '19 February 2025'],
  ['Comptroller and Auditor General', 'K. Sanjay Murthy', '21 November 2024'],
  ['Governor, Reserve Bank of India', 'Sanjay Malhotra', '11 December 2024'],
];

/** [state, chief minister, party, since, governor, governor since] */
export const STATES_REAL: [string, string, string, string, string, string][] = [
  ['Andhra Pradesh', 'N. Chandrababu Naidu', 'TDP', '12 Jun 2024', 'Syed Abdul Nazeer', '24 Feb 2023'],
  ['Arunachal Pradesh', 'Pema Khandu', 'BJP', '17 Jul 2016', 'Kaiwalya Trivikram Parnaik', '16 Feb 2023'],
  ['Assam', 'Himanta Biswa Sarma', 'BJP', '10 May 2021', 'Lakshman Acharya', '30 Jul 2024'],
  ['Bihar', 'Samrat Choudhary', 'BJP', '15 Apr 2026', 'Syed Ata Hasnain', '14 Mar 2026'],
  ['Chhattisgarh', 'Vishnu Deo Sai', 'BJP', '13 Dec 2023', 'Ramen Deka', '31 Jul 2024'],
  ['Goa', 'Pramod Sawant', 'BJP', '19 Mar 2019', 'Ashok Gajapathi Raju', '26 Jul 2025'],
  ['Gujarat', 'Bhupendrabhai Patel', 'BJP', '13 Sep 2021', 'Acharya Devvrat', '22 Jul 2019'],
  ['Haryana', 'Nayab Singh Saini', 'BJP', '12 Mar 2024', 'Ashim Kumar Ghosh', '21 Jul 2025'],
  ['Himachal Pradesh', 'Sukhvinder Singh Sukhu', 'INC', '11 Dec 2022', 'Kavinder Gupta', '10 Mar 2026'],
  ['Jharkhand', 'Hemant Soren', 'JMM', '4 Jul 2024', 'Santosh Kumar Gangwar', '31 Jul 2024'],
  ['Karnataka', 'D. K. Shivakumar', 'INC', '3 Jun 2026', 'Sudha Yadav', '16 Oct 2026'],
  ['Kerala', 'V. D. Satheesan', 'INC', '18 May 2026', 'Om Prakash Mathur', '23 Oct 2026'],
  ['Madhya Pradesh', 'Mohan Yadav', 'BJP', '13 Dec 2023', 'Mangubhai C. Patel', '8 Jul 2021'],
  ['Maharashtra', 'Devendra Fadnavis', 'BJP', '5 Dec 2024', 'Jishnu Dev Varma', '10 Mar 2026'],
  ['Manipur', 'Yumnam Khemchand Singh', 'BJP', '4 Feb 2026', 'Ajay Kumar Bhalla', '3 Jan 2025'],
  ['Meghalaya', 'Conrad Sangma', 'NPP', '6 Mar 2018', 'C. H. Vijayashankar', '30 Jul 2024'],
  ['Mizoram', 'Lalduhoma', 'ZPM', '8 Dec 2023', 'V. K. Singh', '16 Jan 2025'],
  ['Nagaland', 'Neiphiu Rio', 'NPF', '8 Mar 2018', 'Nand Kishore Yadav', '13 Mar 2026'],
  ['Odisha', 'Mohan Charan Majhi', 'BJP', '12 Jun 2024', 'Braj Mohan Ram', '18 Oct 2026'],
  ['Punjab', 'Bhagwant Mann', 'AAP', '16 Mar 2022', 'Gulab Chand Kataria', '31 Jul 2024'],
  ['Rajasthan', 'Bhajan Lal Sharma', 'BJP', '15 Dec 2023', 'Haribhau Bagade', 'not shown in source'],
  ['Sikkim', 'Prem Singh Tamang', 'SKM', '27 May 2019', 'Dushyant Kumar Gautam', '19 Oct 2026'],
  ['Tamil Nadu', 'C. Joseph Vijay', 'TVK', '10 May 2026', 'Rajendra Arlekar', '12 Mar 2026'],
  ['Telangana', 'Revanth Reddy', 'INC', '7 Dec 2023', 'Shiv Pratap Shukla', '11 Mar 2026'],
  ['Tripura', 'Manik Saha', 'BJP', '15 May 2022', 'N. Indrasena Reddy', '26 Oct 2023'],
  ['Uttar Pradesh', 'Yogi Adityanath', 'BJP', '19 Mar 2017', 'Anandiben Patel', '29 Jul 2019'],
  ['Uttarakhand', 'Pushkar Singh Dhami', 'BJP', '4 Jul 2021', 'Dhal Singh Bisen', '19 Oct 2026'],
  ['West Bengal', 'Suvendu Adhikari', 'BJP', '9 May 2026', 'R. N. Ravi', '12 Mar 2026'],
  ['Delhi (UT)', 'Rekha Gupta', 'BJP', '20 Feb 2025', 'Taranjit Singh Sandhu (Lt. Governor)', '11 Mar 2026'],
  ['Jammu and Kashmir (UT)', 'Omar Abdullah', 'JKNC', '16 Oct 2024', 'Manoj Sinha (Lt. Governor)', '7 Aug 2020'],
  ['Puducherry (UT)', 'N. Rangaswamy', 'AINRC', '7 May 2021', 'Kuniyil Kailashnathan (Lt. Governor)', '7 Aug 2024'],
];

export const LOK_SABHA: [string, number][] = [
  ['Bharatiya Janata Party', 240], ['Indian National Congress', 98], ['Samajwadi Party', 37], ['Dravida Munnetra Kazhagam', 22],
  ['Nationalist Citizens Party of India', 20], ['Telugu Desam Party', 16], ['Shiv Sena', 13], ['Janata Dal (United)', 12],
  ['Mamata All India Trinamool Congress', 8], ['Nationalist Congress Party (Sharadchandra Pawar)', 8], ['Lok Janshakti Party (Ram Vilas)', 5],
  ['Communist Party of India (Marxist)', 4], ['Rashtriya Janata Dal', 4], ['YSR Congress Party', 4],
  ['Ten parties with 2 or 3 seats each', 23], ['Nineteen parties with 1 seat each', 19], ['Independents', 6], ['Vacant', 4],
];

export const NATIONAL_PARTIES = ['Aam Aadmi Party', 'Bahujan Samaj Party', 'Bharatiya Janata Party', 'Communist Party of India (Marxist)', 'Indian National Congress', "National People's Party"];

export const NOTES: { title: string; text: string; src: string }[] = [
  { title: 'More seats are coming, but not yet', src: 'a107', text: 'The Constitution (107th Amendment) Act came into force on 12 December 2026. It provides for a uniform 50% rise in Lok Sabha and Assembly seats and for one-third of seats to be reserved for women, after delimitation. The sitting Lok Sabha still has 543 seats, so this game uses today\'s seat numbers.' },
  { title: 'Interest rates', src: 'rbi', text: 'In its December 2026 review the RBI raised the repo rate from 5.50% to 6.00%. It projected 2026-27 growth at 7.5% and consumer inflation at 5.3%. The game starts near these values and then invents its own future.' },
];

export const INSTITUTIONS: [string, string][] = [
  ['Gram Sabha', 'Every registered voter of a village panchayat area. Article 243A lets state law decide its powers.'],
  ['Panchayats and municipalities', 'Constitutional bodies since the 73rd and 74th Amendments. States decide how much money and power they really get.'],
  ['Governor', 'Head of a state. Acts on the advice of the council of ministers except where the Constitution gives discretion (Article 163).'],
  ['President', 'May return an ordinary bill once for reconsideration; must assent if Parliament passes it again (Article 111). A money bill cannot be returned.'],
  ['Tenth Schedule', 'A member who defects can lose the seat. A merger needs two-thirds of the legislature party.'],
  ['Comptroller and Auditor General', 'Audits Union and state accounts and reports to the legislature.'],
  ['Reserve Bank of India', 'Sets the repo rate through its Monetary Policy Committee and runs government bond auctions. Ministers do not set the rate.'],
  ['Election Commission of India', 'Runs Lok Sabha, Assembly, Rajya Sabha and Presidential elections. State Election Commissions run local polls.'],
  ['Lokayukta and Lokpal', 'Anti-corruption ombudsmen in states and at the Union.'],
  ['Right to Information Act, 2005', 'Any citizen can ask a public authority for records and must normally be answered within 30 days.'],
];
