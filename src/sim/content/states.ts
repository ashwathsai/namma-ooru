/** Real states: seat numbers are elected Assembly and Lok Sabha seats before the coming delimitation. Population: Census 2011, in crore. */
export type Biome = 'coast' | 'delta' | 'plain' | 'dry' | 'hill';
export type Region = 'tamil' | 'telugu' | 'kannada' | 'malayalam' | 'marathi' | 'gujarati' | 'hindi' | 'punjabi' | 'bengali' | 'odia' | 'assamese' | 'northeast' | 'nepali' | 'konkani';
export interface StateDef { id: string; name: string; capital: string; mla: number; mp: number; rs: number; pop: number; region: Region; biome: Biome; flood: number; drought: number; cyclone: number }
const S = (id: string, name: string, capital: string, mla: number, mp: number, rs: number, pop: number, region: Region, biome: Biome, flood: number, drought: number, cyclone: number): StateDef =>
  ({ id, name, capital, mla, mp, rs, pop, region, biome, flood, drought, cyclone });

export const STATES: StateDef[] = [
  S('AP', 'Andhra Pradesh', 'Amaravati', 175, 25, 11, 4.96, 'telugu', 'coast', 2, 2, 3),
  S('AR', 'Arunachal Pradesh', 'Itanagar', 60, 2, 1, 0.14, 'northeast', 'hill', 3, 0, 0),
  S('AS', 'Assam', 'Dispur', 126, 14, 7, 3.12, 'assamese', 'delta', 3, 1, 0),
  S('BR', 'Bihar', 'Patna', 243, 40, 16, 10.41, 'hindi', 'plain', 3, 2, 0),
  S('CG', 'Chhattisgarh', 'Raipur', 90, 11, 5, 2.55, 'hindi', 'plain', 1, 2, 0),
  S('GA', 'Goa', 'Panaji', 40, 2, 1, 0.15, 'konkani', 'coast', 2, 0, 1),
  S('GJ', 'Gujarat', 'Gandhinagar', 182, 26, 11, 6.04, 'gujarati', 'dry', 2, 3, 2),
  S('HR', 'Haryana', 'Chandigarh', 90, 10, 5, 2.54, 'hindi', 'plain', 1, 2, 0),
  S('HP', 'Himachal Pradesh', 'Shimla', 68, 4, 3, 0.69, 'hindi', 'hill', 3, 1, 0),
  S('JH', 'Jharkhand', 'Ranchi', 81, 14, 6, 3.30, 'hindi', 'plain', 1, 2, 0),
  S('KA', 'Karnataka', 'Bengaluru', 224, 28, 12, 6.11, 'kannada', 'dry', 2, 3, 0),
  S('KL', 'Kerala', 'Thiruvananthapuram', 140, 20, 9, 3.34, 'malayalam', 'coast', 3, 1, 1),
  S('MP', 'Madhya Pradesh', 'Bhopal', 230, 29, 11, 7.26, 'hindi', 'plain', 1, 2, 0),
  S('MH', 'Maharashtra', 'Mumbai', 288, 48, 19, 11.24, 'marathi', 'dry', 2, 3, 1),
  S('MN', 'Manipur', 'Imphal', 60, 2, 1, 0.29, 'northeast', 'hill', 2, 0, 0),
  S('ML', 'Meghalaya', 'Shillong', 60, 2, 1, 0.30, 'northeast', 'hill', 2, 0, 0),
  S('MZ', 'Mizoram', 'Aizawl', 40, 1, 1, 0.11, 'northeast', 'hill', 2, 0, 0),
  S('NL', 'Nagaland', 'Kohima', 60, 1, 1, 0.20, 'northeast', 'hill', 2, 0, 0),
  S('OD', 'Odisha', 'Bhubaneswar', 147, 21, 10, 4.20, 'odia', 'coast', 2, 2, 3),
  S('PB', 'Punjab', 'Chandigarh', 117, 13, 7, 2.77, 'punjabi', 'plain', 2, 1, 0),
  S('RJ', 'Rajasthan', 'Jaipur', 200, 25, 10, 6.85, 'hindi', 'dry', 1, 3, 0),
  S('SK', 'Sikkim', 'Gangtok', 32, 1, 1, 0.06, 'nepali', 'hill', 3, 0, 0),
  S('TN', 'Tamil Nadu', 'Chennai', 234, 39, 18, 7.21, 'tamil', 'coast', 2, 2, 3),
  S('TG', 'Telangana', 'Hyderabad', 119, 17, 7, 3.50, 'telugu', 'dry', 2, 2, 0),
  S('TR', 'Tripura', 'Agartala', 60, 2, 1, 0.37, 'bengali', 'hill', 2, 0, 0),
  S('UP', 'Uttar Pradesh', 'Lucknow', 403, 80, 31, 19.98, 'hindi', 'plain', 2, 2, 0),
  S('UK', 'Uttarakhand', 'Dehradun', 70, 5, 3, 1.01, 'hindi', 'hill', 3, 1, 0),
  S('WB', 'West Bengal', 'Kolkata', 294, 42, 16, 9.13, 'bengali', 'delta', 3, 1, 3),
  /* Union territories. Three have an elected Assembly. The other five have 0 Assembly seats. */
  S('AN', 'Andaman and Nicobar Islands', 'Port Blair', 0, 1, 0, 0.04, 'bengali', 'coast', 2, 0, 2),
  S('CH', 'Chandigarh', 'Chandigarh', 0, 1, 0, 0.11, 'punjabi', 'plain', 1, 1, 0),
  S('DN', 'Dadra and Nagar Haveli and Daman and Diu', 'Daman', 0, 2, 0, 0.06, 'gujarati', 'coast', 2, 1, 2),
  S('DL', 'Delhi', 'New Delhi', 70, 7, 3, 1.68, 'hindi', 'plain', 2, 1, 0),
  S('JK', 'Jammu and Kashmir', 'Srinagar', 90, 5, 4, 1.23, 'hindi', 'hill', 3, 0, 0),
  S('LA', 'Ladakh', 'Leh', 0, 1, 0, 0.03, 'nepali', 'hill', 2, 1, 0),
  S('LD', 'Lakshadweep', 'Kavaratti', 0, 1, 0, 0.006, 'malayalam', 'coast', 1, 0, 2),
  S('PY', 'Puducherry', 'Puducherry', 30, 1, 1, 0.12, 'tamil', 'coast', 2, 1, 3),
];
export const isUT = (id: string): boolean => ['AN', 'CH', 'DN', 'DL', 'JK', 'LA', 'LD', 'PY'].includes(id);
export const LOK_SABHA_SEATS = 543;
export const RAJYA_SABHA_SEATS = 245;
export const stateById = (id: string): StateDef => STATES.find(s => s.id === id) ?? STATES[22]!;
