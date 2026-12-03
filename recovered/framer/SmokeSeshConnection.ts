import { createClient } from "@supabase/supabase-js";
export const ssClient = createClient("__REDACTED_CLEAN_SOCIAL_SUPABASE_URL__","__REDACTED_CLEAN_SOCIAL_PUBLISHABLE_KEY__", {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
