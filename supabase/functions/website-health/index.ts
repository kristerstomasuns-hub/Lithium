import { createClient } from "npm:@supabase/supabase-js@2";
const siteOrigins = new Set(["https://lithium-exec.com","https://www.lithium-exec.com"]);
const allowed = new Set(["operational","degraded","unavailable"]);
Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string,string> = { "Content-Type":"application/json", "Cache-Control":"no-store", "Vary":"Origin" };
  if (siteOrigins.has(origin)) Object.assign(headers, {
    "Access-Control-Allow-Origin":origin, "Access-Control-Allow-Methods":"GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type"
  });
  const reply = (value:unknown,status=200) => Response.json(value,{status,headers});
  if (req.method==="OPTIONS") return new Response(null,{status:siteOrigins.has(origin)?204:403,headers});
  if (req.method!=="GET" && req.method!=="POST") return reply({error:"METHOD_NOT_ALLOWED"},405);
  const authorization = req.headers.get("authorization") ?? "";
  if (req.method==="POST" && (!siteOrigins.has(origin) || !authorization.startsWith("Bearer "))) return reply({error:"FORBIDDEN"},403);
  const db = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{
    auth:{persistSession:false,autoRefreshToken:false},
    global: {headers:req.method==="POST"?{Authorization:authorization}:{}}
  });
  try {
    let query;
    if (req.method==="POST") {
      const input = await req.json().catch(()=>null);
      if (!input || !allowed.has(input.availability) || typeof input.note!=="string" || input.note.length>140)
        return reply({error:"INVALID_STATUS"},400);
      query = db.from("website_health_status").update({availability:input.availability,note:input.note.trim()})
        .eq("id",1).select("availability,note").maybeSingle();
    } else {
      query = db.from("website_health_status").select("availability,note").eq("id",1).maybeSingle();
    }
    const {data,error} = await query;
    if (!data && req.method==="POST" && (!error || error.code==="42501" || error.code==="PGRST301")) return reply({error:"FORBIDDEN"},403);
    if (error || !data) return reply({error:"STATUS_UNAVAILABLE"},503);
    if (req.method==="GET") headers["Cache-Control"]="public, max-age=30";
    return reply({scope:"website-services",availability:data.availability,note:data.note});
  } catch {
    return reply({error:"STATUS_UNAVAILABLE"},503);
  }
});
