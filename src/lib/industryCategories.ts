export type IndustryOption = {id:string; label:string; question?:string};
type Sector = IndustryOption & {pattern:RegExp};

// Match the company's recorded line of business. Specific products and services
// take precedence over broad routes to market such as manufacturing or wholesale.
const sectors:Sector[] = [
 {id:'recruitment',label:'Recruitment & Staffing',pattern:/\b(recruit(?:ment|ing|ers?)?|staffing|staff agenc(?:y|ies)|executive search|head ?hunt(?:ing|ers?)?|employment (?:agenc(?:y|ies)|placement))\b/,question:'When you place someone overseas, who receives the client fee and who pays the contractor?'},
 {id:'machinery',label:'Industrial Machinery & Equipment',pattern:/\b(machinery|machine tools?|industrial equipment|(?:agricultural|construction|heavy) equipment|equipment (?:distribution|importers?)|warehouse automation|lift (?:installation|maintenance))\b/,question:'When you buy equipment or spare parts, who agrees the currency with the manufacturer?'},
 {id:'travel',label:'Travel & Tourism',pattern:/\b(travel|tourism|tours?|tour operators?|holidays?|hospitality|hotels?|villa booking)\b/,question:'When a customer books a trip, do you settle directly with any overseas suppliers?'},
 {id:'food-drink',label:'Food & Drink',pattern:/\b(food|drink|beverages?|wines?|spirits|distill(?:ing|ery)|seafood|fish|grocer(?:y|ies)|coffee|tea|cheese|fruit|nuts|fresh produce|grain|malt|herbs|salads|agriculture|farming)\b/,question:'For the products you buy or sell overseas, who sets the invoice currency?'},
 {id:'software',label:'Software & IT Services',pattern:/\b(software|saas|it services|it transformation|technology (?:services|consultancy|delivery))\b|^technology$/,question:'Are any subscriptions, licences or overseas delivery costs invoiced in a different currency from your sales?'},
 {id:'marketing',label:'Marketing & Advertising',pattern:/\b(marketing|advertising|branding|media buying|public relations)\b/,question:'On an international campaign, does your team pay overseas media or production suppliers directly?'},
 {id:'events',label:'Events & Production',pattern:/\b(events?|exhibitions?|conferences?|live production)\b/,question:'For events abroad, who pays the venues and production partners, and in what currency?'},
 {id:'logistics',label:'Freight & Logistics',pattern:/\b(logistics|freight|shipping|haulage|transportation|transport services)\b/,question:'How are overseas carrier charges settled compared with the currency you bill your customers in?'},
 {id:'languages',label:'Translation & Language Services',pattern:/\b(translation|interpreting|localisation|localization|language services)\b/,question:'Do you pay overseas linguists directly, and are their invoices in the same currency as client fees?'},
 {id:'media',label:'Media & Publishing',pattern:/\b(publishing|broadcasting|film production|entertainment|media production)\b/,question:'Do any rights, royalties or production fees cross borders, and who handles those payments?'},
 {id:'electronics',label:'Electronics & Electrical',pattern:/\b(electronics?|electrical|computer (?:components|hardware)|semiconductors?|appliances?)\b/,question:'Who buys the components or finished stock, and do suppliers quote in sterling or another currency?'},
 {id:'healthcare',label:'Healthcare & Medical Devices',pattern:/\b(medical|healthcare|pharma(?:ceuticals?)?|patient handling|patient lifting)\b/,question:'Do you source any equipment or supplies directly from overseas manufacturers?'},
 {id:'aerospace',label:'Aerospace & Aviation',pattern:/\b(aviation|aerospace|aircraft)\b/,question:'When you buy or sell aircraft parts, which entity agrees the invoice currency?'},
 {id:'automotive',label:'Automotive',pattern:/\b(automotive|motor vehicles?|vehicle parts|motor trade)\b/,question:'Do overseas customers or suppliers invoice your business directly for vehicles or parts?'},
 {id:'packaging',label:'Packaging',pattern:/\b(packaging|cartons?|paper products)\b/,question:'Do you buy materials or finished packaging from overseas suppliers, and how are those purchases priced?'},
 {id:'energy',label:'Energy & Renewables',pattern:/\b(energy|renewables?|utilities|oil and gas)\b/,question:'Which overseas project costs or equipment purchases, if any, are paid by your UK team?'},
 {id:'construction',label:'Construction & Building Products',pattern:/\b(construction|building (?:products|materials|services)|fit out|shopfitting)\b/,question:'Do you buy any building materials directly from abroad or through UK distributors?'},
 {id:'textiles',label:'Clothing & Textiles',pattern:/\b(clothing|apparel|footwear|fashion|textiles?|workwear|garments?)\b/,question:'How far ahead do you agree prices with your factories, and which currency do they invoice in?'},
 {id:'home',label:'Furniture & Homewares',pattern:/\b(furniture|homewares?|interiors|furnishing fabrics|wallpaper|seasonal (?:decorations|lighting)|decorative (?:and seasonal )?lighting|home and seasonal|hot tubs)\b/,question:'For your next stock order, are you paying an overseas factory directly or buying through a UK supplier?'},
 {id:'consumer',label:'Consumer & Leisure Goods',pattern:/\b(toys?|giftware|gifts?|hobby products|model railways|bicycles?|outdoor (?:products|brand)|personal care|sporting goods|consumer (?:products|goods)|promotional merchandise)\b/,question:'How much time passes between placing an overseas stock order and paying the supplier, and in which currency?'},
 {id:'materials',label:'Chemicals, Metals & Materials',pattern:/\b(chemicals?|polymers?|steel (?:import|trad|distribut)\w*|metals? trading|commodit(?:y|ies) trad(?:e|er|ing))\b/,question:'For traded materials, are your supplier invoices and customer receipts in the same currency?'},
 {id:'finance',label:'Financial Services',pattern:/\b(financial services|banking|insurance|investment management)\b/,question:'Which international operating payments, if any, are handled by your team?'},
 {id:'professional',label:'Business & Professional Services',pattern:/\b(professional services|legal services|law firm|accounting|consult(?:ing|ancy)|property services|real estate)\b/,question:'When you deliver work abroad, who invoices the client and pays any local delivery partners?'},
 {id:'manufacturing',label:'Manufacturing',pattern:/\b(manufactur(?:e|ers?|ing)|fabricat(?:e|ion|ors?|ing)|metalworking|precision engineering)\b/,question:'Which raw materials or finished orders, if any, are priced in a currency other than sterling?'},
 {id:'wholesale',label:'Wholesale & Distribution',pattern:/\b(wholesale(?:rs?)?|distribut(?:ion|ors?)|importers?)\b/,question:'Which suppliers do you purchase from directly, and what currencies do they invoice in?'},
];
const fallbacks:IndustryOption[]=[{id:'other',label:'Other Industries'},{id:'unclassified',label:'Unclassified'}];
export const INDUSTRY_OPTIONS:IndustryOption[]=[...sectors.map(({id,label,question})=>({id,label,question})).sort((a,b)=>a.label.localeCompare(b.label)),...fallbacks];
const normalized=(value:string)=>value.toLowerCase().replace(/[&+]/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
const labelIds=new Map(INDUSTRY_OPTIONS.map(o=>[normalized(o.label),o.id]));
for(const [label,id] of [
 ['machinery and equipment distribution','machinery'],['industrial equipment and manufacturing','machinery'],
 ['manufacturing and engineering','manufacturing'],['software and technology','software'],['logistics and freight','logistics'],
 ['packaging and distribution','packaging'],['media and entertainment','media'],['other needs classification','unclassified'],
])labelIds.set(label,id);

export function presetForLabel(label:string){return labelIds.get(normalized(label));}
export function inferredIndustry(sector:string):string{
 const value=normalized(sector||'');
 const preset=labelIds.get(value);
 if(preset)return preset;
 // A named product can describe a supplier to a vertical rather than that vertical.
 if(/\b(?:recruitment|staffing|publishing|travel|hospitality|food) software\b/.test(value))return 'software';
 if(/\b(?:travel|aviation|marine) insurance\b/.test(value))return 'finance';
 if(/\b(?:food|drink|medical|pharmaceutical) packaging\b/.test(value))return 'packaging';
 const industry=sectors.find(s=>s.pattern.test(value));
 if(industry)return industry.id;
 return /\b(retail|education|charit(?:y|ies)|not for profit)\b/.test(value)?'other':'unclassified';
}
export function researchedIndustry(research:string,sector:string){
 const researched=inferredIndustry(research);
 // Use a specific product/service recorded on the lead to refine broad research labels.
 if(['unclassified','other','wholesale','manufacturing','professional'].includes(researched)){
  const raw=inferredIndustry(sector);
  if(raw!=='unclassified'&&(researched==='unclassified'||researched==='other'||!['other','wholesale','manufacturing','professional'].includes(raw)))return raw;
 }
 return researched;
}
