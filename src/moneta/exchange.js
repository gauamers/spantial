export const EXCHANGE_CACHE_KEY = "moneta.exchange-cache.v1";
const SOURCE_TTL = Object.freeze({
  awesome: 75_000,
  bcb: 6 * 60 * 60 * 1000,
  frankfurter: 4 * 60 * 60 * 1000,
  exchangerate: 24 * 60 * 60 * 1000
});
const SOURCE_MAX_AGE = Object.freeze({
  awesome: 20 * 60 * 1000,
  bcb: 6 * 24 * 60 * 60 * 1000,
  frankfurter: 6 * 24 * 60 * 60 * 1000,
  exchangerate: 6 * 24 * 60 * 60 * 1000
});
const SOURCE_META = Object.freeze({
  awesome: { label:"AwesomeAPI", kind:"Market midpoint", url:"https://docs.awesomeapi.com.br/api-de-moedas" },
  bcb: { label:"Banco Central do Brasil · PTAX", kind:"Official reference", url:"https://dadosabertos.bcb.gov.br/pt_BR/dataset/dolar-americano-usd-todos-os-boletins-diarios" },
  frankfurter: { label:"Frankfurter", kind:"Central-bank reference blend", url:"https://frankfurter.dev/" },
  exchangerate: { label:"ExchangeRate-API", kind:"Daily reference", url:"https://www.exchangerate-api.com/docs/free" }
});
const PRICE_LEVEL_URL = "https://api.worldbank.org/v2/country/BRA;CAN;USA/indicator/PA.NUS.PRVT.PLI?format=json&per_page=100";

function safeStorage(){
  try{return globalThis.localStorage??null;}catch{return null;}
}
export function readExchangeCache(storage=safeStorage()){
  try{
    const raw=storage?.getItem(EXCHANGE_CACHE_KEY);
    if(!raw)return {version:1,providers:{},priceLevels:null};
    const value=JSON.parse(raw);
    return {version:1,providers:value.providers&&typeof value.providers==="object"?value.providers:{},priceLevels:value.priceLevels??null};
  }catch{return {version:1,providers:{},priceLevels:null};}
}
function writeExchangeCache(cache,storage=safeStorage()){
  try{storage?.setItem(EXCHANGE_CACHE_KEY,JSON.stringify(cache));return true;}catch{return false;}
}
function parseDate(value){
  if(value===null||value===undefined||value==="")return null;
  if(typeof value==="number")return Number.isFinite(value)?(value<100000000000?value*1000:value):null;
  const text=String(value).trim();
  if(/^\d{10}$/.test(text))return Number(text)*1000;
  if(/^\d{13}$/.test(text))return Number(text);
  const timestamp=Date.parse(text);
  return Number.isFinite(timestamp)?timestamp:null;
}
function ageMs(quote,now){
  const at=parseDate(quote?.observedAt)||Number(quote?.fetchedAt)||0;
  return at?Math.max(0,now-at):Infinity;
}
function toQuote(provider,currency,rate,observedAt,now,fromCache=false){
  const meta=SOURCE_META[provider];
  const observed=parseDate(observedAt)||now;
  return {
    provider,label:meta.label,kind:meta.kind,currency,quoteCurrency:"BRL",
    rate:Number(rate),observedAt:new Date(observed).toISOString(),
    fetchedAt:now,fromCache,sourceUrl:meta.url
  };
}
async function fetchJSON(url,fetchImpl,timeoutMs=8000){
  const response=await fetchImpl(url,{method:"GET",headers:{Accept:"application/json"},mode:"cors",cache:"no-store",signal:AbortSignal.timeout(timeoutMs)});
  if(!response.ok)throw new Error("HTTP "+response.status);
  return response.json();
}
function bcbDateRange(now){
  const end=new Date(now),start=new Date(now-7*24*60*60*1000);
  const fmt=date=>String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0")+"-"+date.getFullYear();
  return {start:fmt(start),end:fmt(end)};
}
async function fetchAwesome(currency,fetchImpl,now){
  const url="https://economia.awesomeapi.com.br/json/last/"+currency+"-BRL";
  const data=await fetchJSON(url,fetchImpl);
  const row=data?.[currency+"BRL"];
  const bid=Number(row?.bid),ask=Number(row?.ask);
  if(!Number.isFinite(bid)||!Number.isFinite(ask)||bid<=0||ask<=0)throw new Error("Quote data was incomplete.");
  return toQuote("awesome",currency,(bid+ask)/2,row.timestamp||row.create_date,now);
}
async function fetchBCB(currency,fetchImpl,now){
  const dates=bcbDateRange(now);
  const query="https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?"+
    "@moeda='"+currency+"'&@dataInicial='"+dates.start+"'&@dataFinalCotacao='"+dates.end+"'&$format=json&$orderby=dataHoraCotacao%20desc&$top=1";
  const data=await fetchJSON(query,fetchImpl);
  const row=data?.value?.[0];
  const buy=Number(row?.cotacaoCompra),sell=Number(row?.cotacaoVenda);
  if(!Number.isFinite(buy)||!Number.isFinite(sell)||buy<=0||sell<=0)throw new Error("No PTAX publication was returned for this period.");
  return toQuote("bcb",currency,(buy+sell)/2,row.dataHoraCotacao||row.data,now);
}
async function fetchFrankfurter(currency,fetchImpl,now){
  const url="https://api.frankfurter.dev/v2/rates?base="+currency+"&quotes=BRL";
  const data=await fetchJSON(url,fetchImpl);
  const row=Array.isArray(data)?data.find(item=>item.quote==="BRL"):null;
  const rate=Number(row?.rate);
  if(!Number.isFinite(rate)||rate<=0)throw new Error("No reference rate was returned.");
  return toQuote("frankfurter",currency,rate,row.date,now);
}
async function fetchExchangeRate(currency,fetchImpl,now){
  const url="https://open.er-api.com/v6/latest/"+currency;
  const data=await fetchJSON(url,fetchImpl);
  const rate=Number(data?.rates?.BRL);
  if(data?.result!=="success"||!Number.isFinite(rate)||rate<=0)throw new Error("The daily reference endpoint did not return a valid rate.");
  return toQuote("exchangerate",currency,rate,data.time_last_update_unix||data.time_last_update_utc,now);
}
const sourceFetchers={awesome:fetchAwesome,bcb:fetchBCB,frankfurter:fetchFrankfurter,exchangerate:fetchExchangeRate};

function classifyQuote(quote,now){
  if(!Number.isFinite(quote?.rate)||quote.rate<=0)return {...quote,usable:false,stale:true};
  const age=ageMs(quote,now),max=SOURCE_MAX_AGE[quote.provider]||0;
  return {...quote,ageMs:age,stale:age>max,usable:age<=max};
}
export function summariseQuotes(quotes,now=Date.now()){
  const all=quotes.map(quote=>classifyQuote(quote,now));
  const valid=all.filter(quote=>quote.usable);
  if(!valid.length)return {currency:quotes[0]?.currency??null,rate:null,quotes:all,used:[],confidence:"Unavailable",spreadPercent:null,updatedAt:null};
  const sorted=valid.map(item=>item.rate).sort((a,b)=>a-b);
  const mid=sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
  const used=valid.filter(item=>Math.abs(item.rate-mid)/mid<=0.035);
  const accepted=used.length?used:valid;
  const rate=accepted.reduce((sum,item)=>sum+item.rate,0)/accepted.length;
  const low=Math.min(...accepted.map(item=>item.rate)),high=Math.max(...accepted.map(item=>item.rate));
  const spreadPercent=rate?((high-low)/rate)*100:0;
  const confidence=accepted.length>=3&&spreadPercent<=1.5?"Strong":accepted.length>=2?"Moderate":accepted.length===1?"Limited":"Unavailable";
  const usedIds=new Set(accepted.map(item=>item.provider));
  return {
    currency:quotes[0]?.currency??null,rate,quotes:all.map(item=>({...item,used:usedIds.has(item.provider),outlier:item.usable&&!usedIds.has(item.provider)})),
    used:accepted.map(item=>item.provider),confidence,spreadPercent,
    low,high,updatedAt:accepted.map(item=>item.observedAt).sort().at(-1)||null
  };
}
async function getOneSource(provider,currency,cache,fetchImpl,now,force){
  const key=provider+":"+currency;
  const existing=cache.providers[key];
  const age=existing?Math.max(0,now-(Number(existing.fetchedAt)||0)):Infinity;
  if(existing&&age<SOURCE_TTL[provider]&&!force){
    return {...existing,fromCache:true};
  }
  try{
    const fresh=await sourceFetchers[provider](currency,fetchImpl,now);
    cache.providers[key]=fresh;
    return fresh;
  }catch(error){
    if(existing){
      return {...existing,fromCache:true,error:String(error?.message||error)};
    }
    return {provider,label:SOURCE_META[provider].label,kind:SOURCE_META[provider].kind,currency,quoteCurrency:"BRL",rate:null,observedAt:null,fetchedAt:now,fromCache:false,error:String(error?.message||error),sourceUrl:SOURCE_META[provider].url};
  }
}
export async function refreshExchangeRates({fetchImpl=globalThis.fetch,now=Date.now(),force=false,storage=safeStorage()}={}){
  if(typeof fetchImpl!=="function")throw new Error("This browser does not support network requests.");
  const cache=readExchangeCache(storage);
  const providers=Object.keys(sourceFetchers);
  const currencies=["USD","CAD"];
  const tasks=currencies.flatMap(currency=>providers.map(provider=>getOneSource(provider,currency,cache,fetchImpl,now,force)));
  const results=await Promise.all(tasks);
  const grouped={USD:[],CAD:[]};
  for(const quote of results)grouped[quote.currency].push(quote);
  const summaries={USD:summariseQuotes(grouped.USD,now),CAD:summariseQuotes(grouped.CAD,now)};
  const snapshot={version:1,refreshedAt:new Date(now).toISOString(),summaries,providers:results};
  writeExchangeCache(cache,storage);
  return snapshot;
}
export function readCachedExchangeSnapshot(now=Date.now(),storage=safeStorage()){
  const cache=readExchangeCache(storage);
  const providers=Object.values(cache.providers||{});
  if(!providers.length)return null;
  const summaries={USD:summariseQuotes(providers.filter(item=>item.currency==="USD"),now),CAD:summariseQuotes(providers.filter(item=>item.currency==="CAD"),now)};
  return {version:1,refreshedAt:new Date(Math.max(...providers.map(item=>Number(item.fetchedAt)||0))).toISOString(),summaries,providers};
}

export async function loadPriceLevelIndices({fetchImpl=globalThis.fetch,now=Date.now(),force=false,storage=safeStorage()}={}){
  const cache=readExchangeCache(storage);
  const cached=cache.priceLevels;
  const age=cached?now-(Number(cached.fetchedAt)||0):Infinity;
  if(cached&&age<30*24*60*60*1000&&!force)return {...cached,fromCache:true,stale:false};
  try{
    const payload=await fetchJSON(PRICE_LEVEL_URL,fetchImpl,10000);
    const observations=Array.isArray(payload?.[1])?payload[1]:[];
    const countries={};
    for(const iso of ["BRA","CAN","USA"]){
      const row=observations.filter(item=>item.countryiso3code===iso&&item.value!==null&&Number.isFinite(Number(item.value)))
        .sort((a,b)=>Number(b.date)-Number(a.date))[0];
      countries[iso]=row?{country:iso,year:Number(row.date),value:Number(row.value)}:null;
    }
    const result={fetchedAt:now,countries,indicator:"PA.NUS.PRVT.PLI",baseCountry:"USA",baseIndex:100,sourceUrl:"https://data.worldbank.org/indicator/PA.NUS.PRVT.PLI"};
    cache.priceLevels=result;
    writeExchangeCache(cache,storage);
    return {...result,fromCache:false,stale:false};
  }catch(error){
    if(cached)return {...cached,fromCache:true,stale:true,error:String(error?.message||error)};
    return {countries:{BRA:null,CAN:null,USA:null},indicator:"PA.NUS.PRVT.PLI",baseCountry:"USA",baseIndex:100,fromCache:false,stale:true,error:String(error?.message||error),sourceUrl:"https://data.worldbank.org/indicator/PA.NUS.PRVT.PLI"};
  }
}
export function exchangeRateFor(currency,snapshot){
  if(currency==="BRL")return 1;
  return snapshot?.summaries?.[currency]?.rate??null;
}
