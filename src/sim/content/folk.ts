import type { Group, Service } from '../types';
/** Work, homes and small troubles for people in the crowd. v is a village, c is a town or a city. The three lists are poor, middling and well off. */
type Three = [string[], string[], string[]];
export const WORK: Record<Group, { v: Three; c: Three }> = {
  farmers: { v: [['Farmer, one acre', 'Goat keeper'], ['Farmer, six acres', 'Flower grower'], ['Farmer, thirty acres']], c: [['Vegetable grower'], ['Dairy farmer'], ['Owner of a coconut farm']] },
  workers: { v: [['Farm labourer', 'Brick maker', 'Well digger'], ['Mason', 'Bus conductor', 'Tractor driver'], ['Building contractor']], c: [['Market porter', 'Street sweeper', 'Building worker'], ['Electrician', 'Bus driver', 'Machine operator'], ['Site engineer']] },
  traders: { v: [['Vegetable seller', 'Tea stall helper'], ['Grocery shopkeeper', 'Cycle repairer'], ['Rice mill owner']], c: [['Pavement seller', 'Fruit seller'], ['Phone shop owner', 'Medicine shop owner'], ['Jewellery shop owner']] },
  youth: { v: [['Looking for work', 'Helper in a garage'], ['College student', 'Nursing student'], ['Preparing for the civil service exam']], c: [['Delivery rider', 'Looking for work'], ['College student', 'Call centre worker'], ['Software engineer']] },
  women: { v: [['Works in other people\'s fields', 'Weaver'], ['Tailor', 'Nursery teacher'], ['Runs a dairy']], c: [['Domestic worker', 'Garment worker'], ['Nurse', 'Shop assistant'], ['Bank officer']] },
  elders: { v: [['Lives on the old-age pension', 'Retired farm labourer'], ['Retired teacher', 'Retired postman'], ['Retired engineer']], c: [['Lives on the old-age pension', 'Retired mill worker'], ['Retired railway clerk', 'Retired teacher'], ['Retired doctor']] },
};
export const FAMILY: Record<'kid' | 'young' | 'grown' | 'old', string[]> = {
  kid: ['Lives with grandparents. Parents work in another state.', 'Eldest of three.', 'Has two sisters and a goat.', 'Shares one bed and one phone with two brothers.'],
  young: ['Lives with parents and a younger brother.', 'Newly married.', 'Shares a room with three others.', 'The first in the family to finish school.'],
  grown: ['Married, two children at school.', 'Married, one daughter in class 9.', 'Raising three children alone.', 'Looks after a mother of 80 and one son.', 'Married. The other half works in the Gulf and calls on Fridays.', 'Married, no children, many opinions about it from relatives.'],
  old: ['Lives with a son\'s family.', 'Lives alone. The children are in the city.', 'Married for fifty years.', 'Brings up a grandchild.'],
};
/** What they ask for, and what happens when you see to it yourself. */
export const TROUBLES: Record<Service, [string, string][]> = {
  water: [['"The tap in our lane has had no handle for two years. We open it with a stone."', 'You found a handle in the store room. It had been waiting there for two years as well.'], ['"The water comes at three in the morning. So does my back pain."', 'You asked the pump operator why three. "Nobody ever asked me for another time," he said. It is six now.']],
  health: [['"The hospital wrote my name wrong. With the wrong name I am somebody else, and somebody else has no card."', 'You sat beside the clerk until one letter was changed. It took four hours. The letter was an "a".'], ['"The medicine is free, on the days when there is medicine."', 'You opened the cupboard yourself. The medicine was there. The key was on leave.']],
  schools: [['"The school says my daughter\'s marks are lost. She came first. That is how I know."', 'The marks were under a table leg, keeping it level. She did come first.'], ['"There is one teacher for five classes. He teaches with his eyebrows."', 'You taught class 3 for a day. By evening you had written the letter for a second teacher, and meant it.']],
  roads: [['"The bus sees me and goes faster."', 'You stood at the stop beside them. The bus stopped. The driver has your number now, and you have his.'], ['"There is a hole in front of my shop. Three people know me only because they fell into it."', 'Two loads of gravel and one evening. It is the only flat piece of that road.']],
  power: [['"They send me the bill of the wedding hall. I have two bulbs."', 'You took both bills to the same counter. The wedding hall is now very unhappy.'], ['"The fan stops when the baby sleeps. It must be the same wire."', 'The lineman came the same day. It really was the same wire.']],
  jobs: [['"I worked eleven weeks on the road. The register says that I was never there."', 'You read the register out loud, in the street. Forty people turned out to have been there.'], ['"I have applied for sixty-one jobs. Two wrote back. One was selling me a course."', 'You sat and wrote number sixty-two together. They start on Monday, at the bus depot.']],
  homes: [['"On paper my house is finished. I am standing in it. Look up."', 'You looked up. Then you made the engineer look up. The roof sheets came by lorry on Friday.'], ['"The rent went up because the road got better. Can you make the road worse again?"', 'You read the rent paper with them. The increase was not legal. The owner had hoped nobody would read it.']],
  safety: [['"The lamp outside the girls\' hostel has been broken since the harvest festival."', 'You changed the bulb yourself, on a borrowed ladder. A girl held it and gave instructions.'], ['"I went to the police station to complain. They asked me what I had done."', 'You went back with them and sat down. Nobody asked that question again.']],
  nature: [['"They burn the town\'s rubbish behind my house on Thursdays. I know that it is Thursday from my grandson\'s cough."', 'You came on Thursday, before the matches did. The lorry turned round.'], ['"We used to swim in that lake. Now even the ducks look at it first."', 'You found the pipe by its smell and had it closed by evening. The ducks have not decided yet.']],
};
export const KID_TROUBLE: [string, string][] = [
  ['"Why does our school toilet have a lock, and who has the key?"', 'The headteacher had the key. Now there is no lock.'], ['"I need a cycle to go to high school. It is nine kilometres, and there are dogs."', 'The cycles were in a government shed, under a sheet, since last year. Now there are forty fewer.'],
  ['"Are you really the leader? You have mud on your shoes."', 'You showed them where the mud came from. They showed you two more places.'],
];
