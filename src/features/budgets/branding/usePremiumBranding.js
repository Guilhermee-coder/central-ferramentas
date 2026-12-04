
/**
 * CENTRAL DE FERRAMENTAS — Premium Brand Profile
 * Perfil comercial sincronizado no Supabase.
 * A autorização final para gravar é sempre a RLS do PostgreSQL.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import { getCloudBudgetAccount } from "../data/cloudBudgetRepository";

export const BRAND_PALETTES = Object.freeze({
  navy: { label: "Azul-marinho", color: "#173B61" },
  ocean: { label: "Azul oceano", color: "#146A94" },
  graphite: { label: "Grafite", color: "#353F4E" },
  forest: { label: "Verde profundo", color: "#246356" },
});

export const BRAND_TEMPLATES = Object.freeze({
  executive: "Executivo",
  editorial: "Editorial",
  minimal: "Minimalista",
});

export const DEFAULT_BRAND_PROFILE = Object.freeze({
  template: "executive",
  palette: "navy",
  businessName: "",
  phone: "",
  email: "",
  address: "",
  tagline: "",
  logoDataUrl: "",
});

const MAX_LOGO_CHARACTERS = 105000;
const FIELDS = {
  businessName: 90,
  phone: 45,
  email: 110,
  address: 180,
  tagline: 140,
};

export function normalizeBrandProfile(candidate) {
  const data = candidate && typeof candidate === "object" && !Array.isArray(candidate)
    ? candidate : {};
  const result = { ...DEFAULT_BRAND_PROFILE };
  if (Object.hasOwn(BRAND_TEMPLATES, data.template)) result.template = data.template;
  if (Object.hasOwn(BRAND_PALETTES, data.palette)) result.palette = data.palette;
  for (const [key, maxLength] of Object.entries(FIELDS)) {
    if (typeof data[key] === "string") result[key] = data[key].slice(0, maxLength);
  }
  if (typeof data.logoDataUrl === "string" && data.logoDataUrl.length <= MAX_LOGO_CHARACTERS &&
      /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data.logoDataUrl)) {
    result.logoDataUrl = data.logoDataUrl;
  }
  return result;
}

export async function prepareLogoImage(file) {
  if (!(file instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Escolha um logotipo PNG, JPG ou WebP.");
  }
  if (file.size > 3 * 1024 * 1024) throw new Error("O arquivo deve ter até 3 MB.");

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth < 1 || image.naturalHeight < 1 ||
        image.naturalWidth * image.naturalHeight > 28000000) {
      throw new Error("A resolução do logotipo é inválida ou grande demais.");
    }
    const ratio = Math.min(1, 460 / image.naturalWidth, 200 / image.naturalHeight);
    const width = Math.max(1, Math.round(image.naturalWidth * ratio));
    const height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Este navegador não conseguiu processar o logotipo.");
    context.drawImage(image, 0, 0, width, height);
    let output = canvas.toDataURL("image/webp", 0.82);
    if (output.length > MAX_LOGO_CHARACTERS) {
      output = canvas.toDataURL("image/webp", 0.58);
    }
    if (output.length > MAX_LOGO_CHARACTERS) {
      throw new Error("O logotipo ficou grande demais. Tente uma imagem mais simples.");
    }
    return output;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function humanError(error) {
  if (error?.code === "42501" || error?.code === "PGRST301") {
    return "Sua assinatura Premium não autoriza salvar alterações no momento.";
  }
  if (error?.code === "42P01") return "A tabela de identidade visual ainda não foi criada no Supabase.";
  return "Não foi possível sincronizar sua identidade visual. Confira a conexão e tente novamente.";
}

export function usePremiumBranding() {
  const [access, setAccess] = useState({
    loading: true, premium: false, signedIn: false, userId: null, error: "",
  });
  const [profile, setProfile] = useState({ ...DEFAULT_BRAND_PROFILE });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const sequence = useRef(0);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    const current = ++sequence.current;
    setAccess((previous) => ({ ...previous, loading: true, error: "" }));
    try {
      const account = await getCloudBudgetAccount();
      if (!mounted.current || current !== sequence.current) return;
      if (!account.user) {
        setProfile({ ...DEFAULT_BRAND_PROFILE });
        setAccess({ loading: false, premium: false, signedIn: false, userId: null, error: "" });
        return;
      }
      const { data, error } = await supabase.from("premium_brand_profiles")
        .select("profile")
        .eq("user_id", account.user.id)
        .maybeSingle();
      if (error) throw error;
      if (!mounted.current || current !== sequence.current) return;
      setProfile(normalizeBrandProfile(data?.profile));
      setAccess({ loading: false, premium: account.premium, signedIn: true,
        userId: account.user.id, error: "" });
    } catch (error) {
      if (!mounted.current || current !== sequence.current) return;
      setProfile({ ...DEFAULT_BRAND_PROFILE });
      setAccess({ loading: false, premium: false, signedIn: false,
        userId: null, error: humanError(error) });
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (["SIGNED_IN", "SIGNED_OUT", "INITIAL_SESSION", "USER_UPDATED"].includes(event)) {
        // Não fazer consultas Supabase sincronamente no callback de Auth.
        setTimeout(() => { if (mounted.current) void refresh(); }, 0);
      }
    });
    return () => {
      mounted.current = false;
      ++sequence.current;
      data.subscription.unsubscribe();
    };
  }, [refresh]);

  const updateProfile = useCallback((patch) => {
    setProfile((previous) => normalizeBrandProfile({ ...previous, ...patch }));
    setFeedback("");
  }, []);

  const saveProfile = useCallback(async () => {
    if (saving) return;
    if (!access.signedIn || !access.userId) throw new Error("Entre na sua conta para continuar.");
    if (!access.premium) throw new Error("É necessário ter Premium ativo para salvar sua identidade visual.");
    setSaving(true);
    setFeedback("");
    try {
      const sanitized = normalizeBrandProfile(profile);
      const { error } = await supabase.from("premium_brand_profiles")
        .upsert({ user_id: access.userId, profile: sanitized }, { onConflict: "user_id" });
      if (error) throw new Error(humanError(error));
      setFeedback("Identidade visual salva na sua conta. Ela estará disponível nos outros dispositivos.");
    } finally {
      setSaving(false);
    }
  }, [access, profile, saving]);

  const resetProfile = useCallback(() => {
    setProfile({ ...DEFAULT_BRAND_PROFILE });
    setFeedback("Configurações restauradas. Clique em Salvar para sincronizar.");
  }, []);

  return {
    access, profile, updateProfile, resetProfile, saveProfile,
    saving, feedback, refresh,
    printProfile: access.premium ? profile : null,
  };
}
