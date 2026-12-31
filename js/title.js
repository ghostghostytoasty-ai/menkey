// OWNER and CREATOR. Each title has a secret code that is typed into the computer in the start room.
// Here are only the fingerprints of the codes: nobody can read the codes from them.
const KEYS={"5a0cd072bf9452a525163f84ada7f57086d2ce957739acfbcfa6ff81e4c5cb04":"OWNER","73116107aa39a1f1b641e4bc7b7e279b425dda089afd8cf0e0e2a92554137f33":"CREATOR"};
const PINK="#ff62b8",OWN=["OWNER","#ffc21f","#1a0f00"],CRE=["CREATOR",PINK,"#2b0018"];
export const LOOK={OWNER:{name:PINK,plates:[OWN,CRE],say:"YOU ARE OWNER AND CREATOR"},CREATOR:{name:PINK,plates:[CRE],say:"YOU ARE A CREATOR"}};      // colour of the name, the signs next to it (word, colour, colour of the word), and what the computer says. The owner is a creator too
export const clean=s=>String(s||"").toUpperCase().replace(/[^0-9A-Z]/g,"");
export async function title(code){const s=clean(code);if(s.length!==10||!globalThis.crypto||!crypto.subtle)return"";const e=new TextEncoder(),k=await crypto.subtle.importKey("raw",e.encode(s),"PBKDF2",false,["deriveBits"]),b=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:e.encode("menkey title"),iterations:250000},k,256);return KEYS[[...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,"0")).join("")]||""}
