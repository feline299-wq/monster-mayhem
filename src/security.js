const {randomBytes,scrypt,timingSafeEqual,createHash}=require('node:crypto');
const {promisify}=require('node:util');const derive=promisify(scrypt);
async function hashPassword(password){const salt=randomBytes(16).toString('hex');const key=await derive(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});return `${salt}:${key.toString('hex')}`;}
async function verifyPassword(password,encoded){const [salt,hex]=encoded.split(':');const key=await derive(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});const stored=Buffer.from(hex,'hex');return stored.length===key.length&&timingSafeEqual(stored,key);}
const digest=value=>createHash('sha256').update(value).digest('hex');const token=()=>randomBytes(32).toString('hex');
function error(status,message){const e=new Error(message);e.status=status;throw e;}
function credentials(body){const {username,password}=body||{};if(typeof username!=='string'||!/^[a-zA-Z0-9_]{3,32}$/.test(username)||typeof password!=='string'||password.length<8||password.length>128)error(400,'Use a 3–32 character username (letters, digits, underscore) and an 8–128 character password.');return {username,password};}
module.exports={hashPassword,verifyPassword,digest,token,error,credentials};
