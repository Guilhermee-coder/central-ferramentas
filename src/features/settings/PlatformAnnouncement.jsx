import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import "./settings.css";
export default function PlatformAnnouncement() {
  const [notice,setNotice] = useState("");
  useEffect(() => {
    let alive = true, seq = 0;
    async function load() {
      const id = ++seq;
      try {
        const {data,error} = await supabase.rpc("read_platform_announcement");
        if (alive && id === seq && !error) setNotice(typeof data === "string" ? data : "");
      } catch { /* A notice must never prevent access to the tools. */ }
    }
    void load();
    const timer = setInterval(() => {if (!document.hidden) void load();},30000);
    return () => {alive=false;clearInterval(timer);};
  },[]);
  return notice ? <aside className="platform-announcement" role="status"><strong>Aviso da plataforma</strong><span>{notice}</span></aside> : null;
}
