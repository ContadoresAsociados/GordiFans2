import { useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  SafeAreaView, StatusBar, TextInput, Alert, Image,
  Dimensions, FlatList, Keyboard, KeyboardAvoidingView,
  Platform, TouchableWithoutFeedback, Share, Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { initializeApp } from "firebase/app";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, sendPasswordResetEmail,
} from "firebase/auth";
import {
  getFirestore, doc, setDoc, getDoc, updateDoc,
  collection, addDoc, getDocs, orderBy, query, where, serverTimestamp,
} from "firebase/firestore";
import {
  getStorage, ref, uploadBytes, getDownloadURL,
} from "firebase/storage";
import * as ImagePicker from "expo-image-picker";
const { getCreatorReviewSummary, getModerationQueue, getVisiblePostsForUser, getPostsByReviewState, canAccessPremiumContent } = require("./utils/postReviewStatus");
const { normalizePlanTier } = require("./utils/customerIdentity");

// ── FIREBASE ─────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyCok54hIXIdlEJgbOlzP3PWZ1RznGXS3e8",
  authDomain: "gordifans-63fe2.firebaseapp.com",
  projectId: "gordifans-63fe2",
  storageBucket: "gordifans-63fe2.firebasestorage.app",
  messagingSenderId: "930608412078",
  appId: "1:930608412078:web:06107eb0e67401d833443f",
};
const app     = initializeApp(firebaseConfig);
const auth    = getAuth(app);
const db      = getFirestore(app);
const storage = getStorage(app);

const SCREEN_W = Dimensions.get("window").width;
const LOGO     = require("./assets/logo.jpeg");
const API_BASE = Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://localhost:4000";
const DEFAULT_GUEST_CUSTOMER_EMAIL = "guest@demo.local";
const getCustomerIdentifier = (activeUser = null) =>
  activeUser?.email || activeUser?.uid || DEFAULT_GUEST_CUSTOMER_EMAIL;

// ── CONSTANTES ────────────────────────────────────────────
const REACTIONS  = ["❤️", "🔥", "😍", "💪", "👏", "🪙"];
const CATEGORIAS = [
  "Lifestyle", "Moda Curvy", "Moda Plus Size", "Fitness", "Baile",
  "Arte", "Belleza", "Cocina", "Viajes", "Motivación",
  "Humor", "Maternidad", "Emprendimiento", "Música", "Otro",
];
const SECTORES = [
  { id: "moda",       label: "Moda",       emoji: "👗" },
  { id: "belleza",    label: "Belleza",     emoji: "💄" },
  { id: "alimentos",  label: "Alimentos",   emoji: "🍽️" },
  { id: "hogar",      label: "Hogar",       emoji: "🏠" },
  { id: "salud",      label: "Salud",       emoji: "💪" },
  { id: "tecnologia", label: "Tecnología",  emoji: "📱" },
  { id: "otro",       label: "Otro",        emoji: "🏷️" },
];
const MARCAS_EJEMPLO = [
  { id: "electrolit", nombre: "Electrolit",      sector: "Salud",     emoji: "💧" },
  { id: "garnier",    nombre: "Garnier Fructis",  sector: "Belleza",   emoji: "💚" },
  { id: "suavitel",   nombre: "Suavitel",         sector: "Hogar",     emoji: "🌸" },
  { id: "liverpool",  nombre: "Liverpool",        sector: "Moda",      emoji: "🛍️" },
  { id: "cyp",        nombre: "C&P Bodega",       sector: "Alimentos", emoji: "🏷️" },
];
const normalizePostStatus = (value = "") => {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_\-\s]+/g, "_")
    .replace(/^_+|_+$/g, "");

  const aliases = {
    published: ["publicado", "published", "approved", "aprobado"],
    pending: ["pendiente_aprobacion", "pending_review", "pending", "pendiente"],
    rejected: ["rechazada", "rejected", "denegada"],
    draft: ["draft", "borrador"],
  };

  for (const [canonical, values] of Object.entries(aliases)) {
    if (values.includes(raw)) return canonical;
  }

  return raw || "published";
};
const getPostStatusKey = (post = {}) => normalizePostStatus(post?.estado ?? post?.status ?? "published");
const getReviewLabel = (post = {}) => {
  const key = getPostStatusKey(post);
  if (key === "pending") return "En revisión";
  if (key === "rejected") return "Rechazada";
  return "Publicado";
};
const TIERS = [
  { id: "fan", label: "Fan",  precio: "$99/mes",    desc: "Todos tus suscriptores" },
  { id: "vip", label: "VIP",  precio: "$249/mes",   desc: "Solo suscriptores VIP"  },
  { id: "ppv", label: "PPV",  precio: "Tú decides", desc: "Venta individual"       },
];
const SAMPLE_FEED = [
  { id: "s1", userName: "karlacurvy",  userHandle: "@karlacurvy",  userEmoji: "🌹", userFoto: "", imagen: "", color: "#3D0A20", fgEmoji: "👗",  tag: "Moda",    caption: "Outfit del día. Talla 3X y me queda divino 🔥",  likes: 24100, comments: 843, tipo: "publico", userId: "sample", hasLink: true  },
  { id: "s2", userName: "gordafit.mx", userHandle: "@gordafit.mx", userEmoji: "🔥", userFoto: "", imagen: "", color: "#0A1A3D", fgEmoji: "🏃‍♀️", tag: "Fitness", caption: "Rutina sin equipo. Parte 3 💪",                    likes: 11400, comments: 521, tipo: "publico", userId: "sample", hasLink: false },
  { id: "s3", userName: "chefcurvy",   userHandle: "@chefcurvy",   userEmoji: "🌸", userFoto: "", imagen: "", color: "#0A2E1A", fgEmoji: "🍽️", tag: "Cocina",  caption: "Enchiladas verdes en 15 min 🌿",                  likes: 8700,  comments: 312, tipo: "pagina",  userId: "sample", hasLink: false },
];
const EXPLORE = [
  { emoji: "💋", name: "Daniela XL",   subs: "12.4K", tag: "Moda"      },
  { emoji: "🌸", name: "Carmen Curvy",  subs: "8.1K",  tag: "Lifestyle" },
  { emoji: "🔥", name: "Paola Plus",    subs: "21K",   tag: "Fitness"   },
  { emoji: "🌙", name: "Isabel XXL",    subs: "5.3K",  tag: "Arte"      },
  { emoji: "✨", name: "Rebeca Gordi",  subs: "9.7K",  tag: "Moda"      },
  { emoji: "🎀", name: "Natalia Full",  subs: "3.8K",  tag: "Lifestyle" },
];

// ══════════════════════════════════════════════════════════
//  PASSWORD INPUT — FUERA de App para evitar re-mount
// ══════════════════════════════════════════════════════════
const PasswordInput = ({ value, onChange, placeholder = "Contraseña", show, onToggle }) => (
  <View style={pw.wrap}>
    <TextInput
      style={pw.inner}
      placeholder={placeholder}
      placeholderTextColor="#666"
      value={value}
      onChangeText={onChange}
      secureTextEntry={!show}
      autoCapitalize="none"
      autoCorrect={false}
    />
    <TouchableOpacity onPress={onToggle} style={pw.eye}>
      <Text style={{ fontSize: 18 }}>{show ? "🙈" : "👁️"}</Text>
    </TouchableOpacity>
  </View>
);
const pw = StyleSheet.create({
  wrap:  { backgroundColor: "#1A1A1A", borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 14, flexDirection: "row", alignItems: "center", marginBottom: 14 },
  inner: { flex: 1, padding: 14, color: "#F5F0EB", fontSize: 15 },
  eye:   { paddingHorizontal: 14, paddingVertical: 12 },
});

// ── VALIDACIONES ──────────────────────────────────────────
const validarPassword = (pass) => {
  if (pass.length < 8)           return "Debe tener al menos 8 caracteres";
  if (!/[A-Z]/.test(pass))       return "Debe incluir al menos una MAYÚSCULA";
  if (!/[a-z]/.test(pass))       return "Debe incluir al menos una minúscula";
  if (!/[!@#$%^&*(),.?_\-+={}\[\]|<>]/.test(pass))
                                  return "Debe incluir al menos un carácter especial";
  return null;
};
const validarRFCMoral = (rfc) =>
  /^[A-ZÑ&]{3}[0-9]{6}[A-Z0-9]{3}$/.test(rfc.toUpperCase().trim());
const validarURL = (url) =>
  /^(https?:\/\/)?(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{2,6}/.test(url);

// ══════════════════════════════════════════════════════════
export default function App() {

  // ── Estado general ────────────────────────────────────
  const [screen,       setScreen]       = useState("splash");
  const [authMode,     setAuthMode]     = useState("login");
  const [loading,      setLoading]      = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [user,         setUser]         = useState(null);
  const [perfil,       setPerfil]       = useState(null);
  const [activeNav,    setActiveNav]    = useState("home");
  const [feedTab,      setFeedTab]      = useState("paraTi");
  const [feedHeight,   setFeedHeight]   = useState(0);
  const [posts,        setPosts]        = useState([]);
  const [marcasVerif,  setMarcasVerif]  = useState([]);
  const [entitlements, setEntitlements] = useState({});
  const [reviewFilter, setReviewFilter] = useState("all");
  const creatorReviewSummary = getCreatorReviewSummary(posts, user?.uid);
  const moderationQueue = getModerationQueue(posts, user?.uid);
  const creatorPosts = Array.isArray(posts) ? posts.filter(post => post.userId === user?.uid || post.uid === user?.uid) : [];
  const filteredCreatorPosts = getPostsByReviewState(creatorPosts, user?.uid, reviewFilter);

  // ── Auth ──────────────────────────────────────────────
  const [userType,     setUserType]     = useState("");
  const [email,        setEmail]        = useState("");
  const [password,     setPassword]     = useState("");
  const [showPass,     setShowPass]     = useState(false);
  const [nombre,       setNombre]       = useState("");

  // ── Registro Marca ────────────────────────────────────
  const [marcaNombre,      setMarcaNombre]      = useState("");
  const [marcaContacto,    setMarcaContacto]    = useState("");
  const [marcaRFC,         setMarcaRFC]         = useState("");
  const [marcaSector,      setMarcaSector]      = useState("");
  const [marcaSectorOtro,  setMarcaSectorOtro]  = useState("");
  const [marcaWeb,         setMarcaWeb]         = useState("");

  // ── Edición perfil ────────────────────────────────────
  const [editando,      setEditando]      = useState(false);
  const [editNombre,    setEditNombre]    = useState("");
  const [editBio,       setEditBio]       = useState("");
  const [editLink,      setEditLink]      = useState("");
  const [editUbicacion, setEditUbicacion] = useState("");

  // ── Recuperar contraseña ──────────────────────────────
  const [showRecuperar,  setShowRecuperar]  = useState(false);
  const [emailRecuperar, setEmailRecuperar] = useState("");

  // ── Nuevo post ────────────────────────────────────────
  const [showNuevoPost,    setShowNuevoPost]    = useState(false);
  const [nuevoPostStep,    setNuevoPostStep]    = useState(1);
  const [nuevoPostCaption, setNuevoPostCaption] = useState("");
  const [nuevoPostImagen,  setNuevoPostImagen]  = useState(null);
  const [nuevoPostEsVideo, setNuevoPostEsVideo] = useState(false);
  const [nuevoPostTag,     setNuevoPostTag]     = useState("Lifestyle");
  const [nuevoPostTipo,    setNuevoPostTipo]    = useState("publico");
  const [nuevoPostMarca,   setNuevoPostMarca]   = useState("");
  const [nuevoPostTier,    setNuevoPostTier]    = useState("fan");

  // ── Reacciones ────────────────────────────────────────
  const [reactionPickerId, setReactionPickerId] = useState(null);
  const [userReactions,    setUserReactions]    = useState({});

  // ── Helper: subir archivo a Storage ──────────────────
  // Convierte URI local → blob → sube a Storage → devuelve URL pública
  const uploadToStorage = async (uri, path) => {
    const response = await fetch(uri);
    const blob     = await response.blob();
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, blob);
    const url = await getDownloadURL(storageRef);
    return url;
  };

  // ── Cargar datos ──────────────────────────────────────
  const cargarPosts = async (activeUser = user) => {
    const customerContext = activeUser || { email: DEFAULT_GUEST_CUSTOMER_EMAIL };

    const mergePosts = (publicPosts = [], creatorPosts = []) => {
      const merged = [...publicPosts, ...creatorPosts];
      const unique = new Map();
      for (const post of merged) {
        const key = post?.id || `${post?.userId || "unknown"}-${post?.creadoEn || Date.now()}-${post?.caption || ""}`;
        if (!unique.has(key)) unique.set(key, { ...post, liked: !!post?.liked });
      }
      return getVisiblePostsForUser(Array.from(unique.values()), activeUser?.uid || user?.uid || null);
    };

    const cargarPostsDelUsuario = async () => {
      if (!activeUser?.uid) return [];
      try {
        const q = query(collection(db, "posts"), where("userId", "==", activeUser.uid));
        const snap = await getDocs(q);
        return snap.docs.map(d => ({ id: d.id, ...d.data(), liked: false }));
      } catch (e) {
        console.log("Error cargando posts del usuario:", e);
        return [];
      }
    };

    try {
      const response = await fetch(`${API_BASE}/posts`, { method: "GET" });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          const publicPosts = data.map(post => ({ ...post, liked: false }));
          const creatorPosts = await cargarPostsDelUsuario();
          const merged = mergePosts(publicPosts, creatorPosts);
          setPosts(merged);
          await syncUserEntitlements(merged, customerContext);
          return;
        }
      }
    } catch (e) {
      console.log("Backend de posts no disponible:", e);
    }

    try {
      const q    = query(collection(db, "posts"), orderBy("creadoEn", "desc"));
      const snap = await getDocs(q);
      const mapped = snap.docs.map(d => ({ id: d.id, ...d.data(), liked: false }));
      setPosts(mapped);
      await syncUserEntitlements(mapped, customerContext);
    } catch (e) { console.log("Error posts:", e); }
  };

  const cargarMarcas = async () => {
    try {
      const q    = query(collection(db, "marcas"), where("status", "==", "aprobada"));
      const snap = await getDocs(q);
      const data = snap.docs.map(d => ({ id: d.id, ...d.data(), emoji: "🏷️" }));
      setMarcasVerif(data.length > 0 ? data : MARCAS_EJEMPLO);
    } catch { setMarcasVerif(MARCAS_EJEMPLO); }
  };

  const syncUserProfileFromBackend = async (firebaseUser) => {
    if (!firebaseUser) return null;
    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`${API_BASE}/me`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.log("No se pudo sincronizar perfil con backend:", error);
      return null;
    }
  };

  const registerUserInBackend = async (firebaseUser, payload) => {
    if (!firebaseUser) return null;
    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`${API_BASE}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        console.log("Registro en backend no disponible:", err.error || response.statusText);
        return null;
      }
      return await response.json();
    } catch (error) {
      console.log("Backend no disponible para registro:", error.message);
      return null;
    }
  };

  const checkEntitlementForPost = async (postId, activeUser = user) => {
    if (!postId) return false;
    const customer = getCustomerIdentifier(activeUser);
    try {
      const response = await fetch(
        `${API_BASE}/entitlement/check?customer=${encodeURIComponent(customer)}&postId=${encodeURIComponent(postId)}`,
        { method: "GET" }
      );
      if (!response.ok) {
        setEntitlements(prev => ({ ...prev, [postId]: false }));
        return false;
      }
      const data = await response.json();
      const ok = !!data?.ok;
      setEntitlements(prev => ({ ...prev, [postId]: ok }));
      return ok;
    } catch (error) {
      console.log("Error comprobando entitlement:", error);
      setEntitlements(prev => ({ ...prev, [postId]: false }));
      return false;
    }
  };

  const syncUserEntitlements = async (list = posts, activeUser = user) => {
    if (!Array.isArray(list)) {
      setEntitlements({});
      return;
    }
    const premiumPosts = list.filter(post => post.tipo === "pagina");
    if (premiumPosts.length === 0) return;

    const results = {};
    const customerContext = activeUser || { email: DEFAULT_GUEST_CUSTOMER_EMAIL };
    for (const post of premiumPosts) {
      results[post.id] = await checkEntitlementForPost(post.id, customerContext);
    }
    setEntitlements(prev => ({ ...prev, ...results }));
  };

  const createCheckoutSessionForPost = async (post, selectedPlan = "fan") => {
    const customer = getCustomerIdentifier(user);
    const plan = normalizePlanTier(selectedPlan || "fan");
    const amount = plan === "vip" ? 249 : 99;

    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/create-checkout-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: post.id,
          amount,
          currency: "mxn",
          customerEmail: customer,
          plan,
          tier: plan,
        }),
      });

      if (!response.ok) {
        throw new Error("checkout session failed");
      }

      const data = await response.json();
      if (data?.url) {
        Alert.alert(
          "💳 Compra de acceso",
          `Plan ${plan.toUpperCase()} seleccionado. Se abrirá la pantalla de pago para completar tu compra.`,
          [{ text: "Continuar", onPress: () => Linking.openURL(data.url) }]
        );
      } else {
        Alert.alert("Pago listo", `Tu acceso al plan ${plan.toUpperCase()} quedará activo al completar la compra.`);
      }
    } catch (error) {
      console.log("Error creando checkout:", error);
      Alert.alert("Error", "No pudimos iniciar el pago. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  // ── Interacciones ─────────────────────────────────────
  const toggleLike = (id) => {
    setPosts(ps => ps.map(p =>
      p.id === id ? { ...p, liked: !p.liked, likes: (p.likes || 0) + (p.liked ? -1 : 1) } : p
    ));
  };

  const sendReaction = (postId, emoji) => {
    const prev   = userReactions[postId];
    const isSame = prev === emoji;
    setUserReactions(r => {
      const n = { ...r };
      if (isSame) delete n[postId];
      else n[postId] = emoji;
      return n;
    });
    if (!prev && !isSame) {
      setPosts(ps => ps.map(p =>
        p.id === postId ? { ...p, likes: (p.likes || 0) + 1 } : p
      ));
    }
    setReactionPickerId(null);
  };

  const compartirPost = async (post) => {
    try {
      await Share.share({
        message: `Mira el contenido de ${post.userName} en GordiFans 🍑\nhttps://gordifans.com`,
      });
    } catch {}
  };

  const enviarRegalo = (post) => {
    Alert.alert(
      `🪙 Regalo para ${post.userName}`,
      "Elige tu regalo:",
      [
        { text: "🌹 Rosa  ·  10 coins",      onPress: () => Alert.alert("🌹 ¡Enviado!", `Le mandaste una rosa a ${post.userName}`) },
        { text: "💋 Beso  ·  50 coins",      onPress: () => Alert.alert("💋 ¡Enviado!", `Le mandaste un beso a ${post.userName}`) },
        { text: "🔥 Fuego  ·  100 coins",    onPress: () => Alert.alert("🔥 ¡Enviado!", `Le mandaste fuego a ${post.userName}`) },
        { text: "💎 Diamante  ·  500 coins", onPress: () => Alert.alert("💎 ¡Enviado!", `Le mandaste un diamante a ${post.userName}`) },
        { text: "Cancelar", style: "cancel" },
      ]
    );
  };

  const verPerfilCreador = (post) => {
    if (post.userId === user?.uid) setActiveNav("profile");
    else Alert.alert(post.userName, `${post.userHandle}\n\n#${(post.tag || "").toLowerCase()}\n\nPróximamente podrás visitar perfiles completos. 🍑`);
  };

  const verPlanesSubscripcion = (post) => {
    Alert.alert(
      `🔒 ${post.userName} — Página Exclusiva`,
      "Elige tu plan:",
      [
        { text: "⭐ Fan · $99/mes", onPress: () => createCheckoutSessionForPost(post, "fan") },
        { text: "💎 VIP · $249/mes", onPress: () => createCheckoutSessionForPost(post, "vip") },
        { text: "Cerrar", style: "cancel" },
      ]
    );
  };

  const actualizarEstadoPublicacion = async (postId, estado, titulo) => {
    if (!postId) return;
    const normalizedEstado = estado === "publicado" ? "publicado" : "rechazada";
    const normalizedStatus = normalizedEstado === "publicado" ? "published" : "rejected";
    setPosts(prev => prev.map(post => post.id === postId ? { ...post, estado: normalizedEstado, status: normalizedStatus } : post));

    try {
      const decision = estado === "publicado" ? "approve" : "reject";
      const response = await fetch(`${API_BASE}/posts/${encodeURIComponent(postId)}/moderation`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, userId: user?.uid || "admin" }),
      });

      if (response.ok) {
        const postRef = doc(db, "posts", postId);
        await updateDoc(postRef, {
          estado: normalizedEstado,
          status: normalizedStatus,
          revisadoEn: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } else {
        throw new Error(`moderation endpoint returned ${response.status}`);
      }

      Alert.alert("✅", `${titulo} la publicación.`);
    } catch (error) {
      console.log("No se pudo actualizar la publicación:", error);
      Alert.alert("Listo", `Se actualizó localmente y quedó marcada como ${normalizedEstado}.`);
    }
  };

  const aprobarPublicacionPendiente = async (postId) => {
    await actualizarEstadoPublicacion(postId, "publicado", "Aprobé");
  };

  const rechazarPublicacionPendiente = async (postId) => {
    await actualizarEstadoPublicacion(postId, "rechazada", "Rechacé");
  };

  const fmtN = (n) =>
    n >= 1000000 ? (n / 1000000).toFixed(1) + "M"
    : n >= 1000  ? (n / 1000).toFixed(1) + "k"
    : String(n);

  // ── Limpiar formulario ────────────────────────────────
  const limpiarFormAuth = () => {
    setEmail(""); setPassword(""); setNombre(""); setUserType("");
    setMarcaNombre(""); setMarcaContacto(""); setMarcaRFC("");
    setMarcaSector(""); setMarcaSectorOtro(""); setMarcaWeb("");
    setShowPass(false);
  };

  // ── Registro ──────────────────────────────────────────
  const handleRegister = async () => {
    if (userType === "Marca") {
      if (!email || !password || !marcaNombre || !marcaContacto || !marcaRFC || !marcaSector)
        { Alert.alert("Campos incompletos", "Llena todos los campos marcados con *"); return; }
      if (marcaSector === "Otro" && !marcaSectorOtro.trim())
        { Alert.alert("Especifica el sector", 'Seleccionaste "Otro" — escribe a qué sector pertenece'); return; }
      if (!validarRFCMoral(marcaRFC))
        { Alert.alert("RFC inválido", "El RFC de empresa debe tener 12 caracteres:\n3 letras + 6 dígitos fecha + 3 homoclave\n\nEjemplo: EMX800101AB3"); return; }
      if (!marcaWeb || !validarURL(marcaWeb))
        { Alert.alert("Sitio web requerido", "El sitio web oficial es obligatorio.\nEj: www.tumarca.com.mx"); return; }
    } else {
      if (!email || !password || !nombre || !userType)
        { Alert.alert("Campos incompletos", "Llena todos los campos"); return; }
    }
    const passError = validarPassword(password);
    if (passError) { Alert.alert("Contraseña insegura", passError); return; }

    setLoading(true);
    try {
      const cred        = await createUserWithEmailAndPassword(auth, email, password);
      const sectorFinal = marcaSector === "Otro" ? marcaSectorOtro.trim() : marcaSector;
      let perfilData;
      if (userType === "Marca") {
        perfilData = {
          nombre: marcaContacto, nombreMarca: marcaNombre, email, userType,
          rfc: marcaRFC.toUpperCase().trim(), sector: sectorFinal, sitioWeb: marcaWeb,
          bio: "", link: "", ubicacion: "", fotoPerfil: "", emoji: "🏷️",
          seguidores: 0, siguiendo: 0, posts: 0, ganado: 0,
          capa1Active: false, capa2Active: false, marcaVerificada: false,
          creadoEn: new Date().toISOString(),
        };
        await setDoc(doc(db, "marcas", cred.user.uid), {
          uid: cred.user.uid, nombre: marcaNombre, contacto: marcaContacto,
          email, rfc: marcaRFC.toUpperCase().trim(), sector: sectorFinal,
          sitioWeb: marcaWeb, emoji: "🏷️", verified: false, status: "pendiente",
          creadoEn: serverTimestamp(),
        });
      } else {
        perfilData = {
          nombre, email, userType, bio: "", link: "", ubicacion: "", fotoPerfil: "",
          emoji: "👤", seguidores: 0, siguiendo: 0, posts: 0, ganado: 0,
          capa1Active: false, capa2Active: false,
          creadoEn: new Date().toISOString(),
        };
      }
      await setDoc(doc(db, "usuarios", cred.user.uid), perfilData);
      const backendPayload = {
        email,
        nombre: userType === "Marca" ? (marcaNombre || nombre || "Marca") : (nombre || "Usuario"),
        tipoUsuario: userType.toLowerCase(),
        password,
      };
      await registerUserInBackend(cred.user, backendPayload).catch(() => null);
      const backendProfile = await syncUserProfileFromBackend(cred.user);
      const mergedPerfil = backendProfile ? { ...perfilData, ...backendProfile } : perfilData;
      setUser(cred.user); setPerfil(mergedPerfil);
      await cargarPosts(cred.user); await cargarMarcas();
      setScreen("home");
      if (userType === "Marca")
        Alert.alert("✅ Registro recibido", `Bienvenida, ${marcaNombre}.\n\nRevisaremos tu información y te notificaremos en 24-48 horas hábiles.`);
    } catch (e) {
      const msgs = { "auth/email-already-in-use": "Este correo ya está registrado", "auth/invalid-email": "Correo no válido" };
      Alert.alert("Error", msgs[e.code] || e.message);
    }
    setLoading(false);
  };

  // ── Login ─────────────────────────────────────────────
  const handleLogin = async () => {
    if (!email || !password) { Alert.alert("Campos incompletos", "Llena todos los campos"); return; }
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, "usuarios", cred.user.uid));
      const backendProfile = await syncUserProfileFromBackend(cred.user);
      const perfilData = snap.data() || {};
      const mergedPerfil = backendProfile ? { ...perfilData, ...backendProfile } : perfilData;
      setUser(cred.user); setPerfil(mergedPerfil);
      await cargarPosts(cred.user); await cargarMarcas();
      setScreen("home");
    } catch { Alert.alert("Error", "Correo o contraseña incorrectos"); }
    setLoading(false);
  };

  // ── Logout ────────────────────────────────────────────
  const handleLogout = async () => {
    await signOut(auth);
    setUser(null); setPerfil(null); setPosts([]); setMarcasVerif([]);
    setUserReactions({}); setReactionPickerId(null);
    limpiarFormAuth();
    setScreen("splash");
  };

  // ── Recuperar contraseña ──────────────────────────────
  const handleRecuperarPassword = async () => {
    if (!emailRecuperar) { Alert.alert("Error", "Escribe tu correo"); return; }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, emailRecuperar);
      Alert.alert("✅ Enviado", "Revisa tu correo para restablecer tu contraseña");
      setShowRecuperar(false); setEmailRecuperar("");
    } catch { Alert.alert("Error", "No encontramos ese correo"); }
    setLoading(false);
  };

  // ── Perfil ────────────────────────────────────────────
  const abrirEdicion = () => {
    setEditNombre(perfil?.nombre || ""); setEditBio(perfil?.bio || "");
    setEditLink(perfil?.link || ""); setEditUbicacion(perfil?.ubicacion || "");
    setEditando(true);
  };

  const handleGuardarPerfil = async () => {
    setLoading(true);
    try {
      const datos = { nombre: editNombre || perfil.nombre, bio: editBio, link: editLink, ubicacion: editUbicacion };
      await updateDoc(doc(db, "usuarios", user.uid), datos);
      setPerfil({ ...perfil, ...datos }); setEditando(false);
      Alert.alert("✅", "Perfil actualizado");
    } catch { Alert.alert("Error", "No se pudo guardar"); }
    setLoading(false);
  };

  // ── Foto de perfil → Storage ──────────────────────────
  const elegirFotoPerfil = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) { Alert.alert("Permiso necesario", "Necesitamos acceso a tu galería"); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, aspect: [1, 1], quality: 0.8,
    });
    if (!result.canceled) {
      setLoading(true);
      setUploadProgress("Subiendo foto de perfil...");
      try {
        const uri = result.assets[0].uri;
        const url = await uploadToStorage(uri, `perfiles/${user.uid}/foto_${Date.now()}.jpg`);
        await updateDoc(doc(db, "usuarios", user.uid), { fotoPerfil: url });
        setPerfil({ ...perfil, fotoPerfil: url });
        Alert.alert("✅", "Foto de perfil actualizada");
      } catch (e) {
        console.log("Error foto perfil:", e);
        Alert.alert("Error", "No se pudo actualizar la foto");
      }
      setUploadProgress("");
      setLoading(false);
    }
  };

  // ── Activar Capa 2 ────────────────────────────────────
  const activarCapa2 = () => {
    Alert.alert(
      "🔒 Activar Página Exclusiva",
      "Elige el plan base de tu página premium:",
      [
        { text: "⭐ Fan · $99/mes", onPress: async () => activarCapa2ConPlan("fan") },
        { text: "💎 VIP · $249/mes", onPress: async () => activarCapa2ConPlan("vip") },
        { text: "Cancelar", style: "cancel" },
      ]
    );
  };

  const activarCapa2ConPlan = async (plan) => {
    const normalizedPlan = normalizePlanTier(plan || "fan");
    try {
      await updateDoc(doc(db, "usuarios", user.uid), {
        capa2Active: true,
        premiumPlan: normalizedPlan,
        plan: normalizedPlan,
        tier: normalizedPlan,
      });
      setPerfil({ ...perfil, capa2Active: true, premiumPlan: normalizedPlan, plan: normalizedPlan, tier: normalizedPlan });
      Alert.alert("🔒 ¡Activada!", `Tu página exclusiva quedó activa con el plan ${normalizedPlan.toUpperCase()}.`);
    } catch { Alert.alert("Error", "No se pudo activar"); }
  };

  // ── Nuevo post ────────────────────────────────────────
  const cancelarNuevoPost = () => {
    setNuevoPostImagen(null); setNuevoPostCaption(""); setNuevoPostTag("Lifestyle");
    setNuevoPostTipo("publico"); setNuevoPostMarca(""); setNuevoPostTier("fan");
    setNuevoPostEsVideo(false); setNuevoPostStep(1); setShowNuevoPost(false);
  };

  // ── Elegir imagen o video → Storage ──────────────────
  const elegirMediaPost = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) { Alert.alert("Permiso necesario", "Necesitamos acceso a tu galería"); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,  // ← imágenes Y videos
      allowsEditing: true,
      aspect: [4, 5],
      quality: 0.8,
      videoMaxDuration: 60,  // máximo 60 segundos
    });
    if (!result.canceled) {
      const asset   = result.assets[0];
      const esVideo = asset.type === "video";
      setNuevoPostImagen(asset.uri);
      setNuevoPostEsVideo(esVideo);
    }
  };

  const irAPaso2 = () => {
    if (!nuevoPostImagen) { Alert.alert("Sin contenido", "Selecciona una foto o video primero"); return; }
    setNuevoPostStep(2);
  };

  // ── Publicar post → sube a Storage primero ────────────
  const publicarPost = async () => {
    if (nuevoPostTipo === "marca" && !nuevoPostMarca)
      { Alert.alert("Selecciona una marca", "Elige la marca con la que colaboras"); return; }
    if (nuevoPostTipo === "pagina" && !perfil?.capa2Active)
      { Alert.alert("Capa 2 no activa", "Activa tu Página Exclusiva desde tu Perfil"); return; }

    setLoading(true);
    try {
      // 1. Subir archivo a Storage
      const ext      = nuevoPostEsVideo ? "mp4" : "jpg";
      const carpeta  = nuevoPostTipo === "pagina" ? "exclusivo" : "posts";
      const path     = `${carpeta}/${user.uid}/${Date.now()}.${ext}`;

      setUploadProgress(nuevoPostEsVideo ? "Subiendo video..." : "Subiendo imagen...");
      const mediaUrl = await uploadToStorage(nuevoPostImagen, path);
      setUploadProgress("Publicando...");

      // 2. Guardar en Firestore solo la URL
      const estado   = nuevoPostTipo === "marca" ? "pendiente_aprobacion" : "publicado";
      const status   = nuevoPostTipo === "marca" ? "pending_review" : "published";
      const postData = {
        uid:        user.uid,
        userId:      user.uid,
        userName:    perfil.userType === "Marca" ? (perfil.nombreMarca || perfil.nombre) : perfil.nombre,
        userHandle:  `@${perfil.nombre.toLowerCase().replace(/ /g, "")}`,
        userEmoji:   perfil.emoji,
        userFoto:    perfil.fotoPerfil || "",
        imagen:      mediaUrl,
        esVideo:     nuevoPostEsVideo,
        caption:     nuevoPostCaption,
        tag:         nuevoPostTag,
        tipo:        nuevoPostTipo,
        marca:       nuevoPostTipo === "marca"  ? nuevoPostMarca : "",
        tier:        nuevoPostTipo === "pagina" ? nuevoPostTier  : "",
        estado,
        status,
        likes: 0, comments: 0,
        isMarca: perfil.userType === "Marca",
        hasLink: !!perfil.link,
        link:    perfil.link || "",
        creadoEn: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        mediaType: nuevoPostEsVideo ? "video" : "image",
        visibility: nuevoPostTipo === "pagina" ? "premium" : "public",
        category: nuevoPostTag,
        isPremium: nuevoPostTipo === "pagina",
        authorName: perfil.userType === "Marca" ? (perfil.nombreMarca || perfil.nombre) : perfil.nombre,
      };

      try {
        const response = await fetch(`${API_BASE}/posts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(postData),
        });
        if (!response.ok) {
          throw new Error("post backend failed");
        }
      } catch (backendError) {
        console.log("Backend post no disponible, usando Firestore local:", backendError);
        await addDoc(collection(db, "posts"), postData);
      }

      await updateDoc(doc(db, "usuarios", user.uid), { posts: (perfil.posts || 0) + 1 });
      setPerfil({ ...perfil, posts: (perfil.posts || 0) + 1 });
      cancelarNuevoPost();
      await cargarPosts(user); setActiveNav("home");

      if (nuevoPostTipo === "marca")
        Alert.alert("⏳ En revisión", `Tu post con ${nuevoPostMarca} aparecerá en el feed tras aprobación (24-48 hrs).`);
      else
        Alert.alert("¡Listo!", nuevoPostTipo === "pagina" ? "🔒 Publicado en tu Página Exclusiva" : "🎉 ¡Post publicado!");
    } catch (e) {
      console.log("Error publicando:", e);
      Alert.alert("No se pudo publicar", "Verifica tu conexión e intenta de nuevo.");
    }
    setUploadProgress("");
    setLoading(false);
  };

  // ── Render item feed ──────────────────────────────────
  const renderFeedItem = ({ item: post }) => {
    const hasFoto    = post.imagen && post.imagen.length > 10;
    const esMarca    = post.tipo === "marca" && post.marca;
    const esPagina   = post.tipo === "pagina";
    const esMiPost   = post.userId === user?.uid;
    const estaPend   = getPostStatusKey(post) === "pending" && !esMiPost;
    if (estaPend) return null;

    const hasEntitlement = canAccessPremiumContent({ userId: user?.uid, post, entitlements });

    // Contenido Capa 2 bloqueado
    if (esPagina && !esMiPost && !hasEntitlement) {
      return (
        <View style={{ height: feedHeight, width: SCREEN_W, backgroundColor: "#0D0D0D", alignItems: "center", justifyContent: "center" }}>
          {hasFoto && <Image source={{ uri: post.imagen }} style={[StyleSheet.absoluteFill, { opacity: 0.06 }]} resizeMode="cover" />}
          <LinearGradient colors={["#0D0D0D", "#1a0a2e", "#0D0D0D"]} style={StyleSheet.absoluteFill} />
          <View style={s.lockCard}>
            <Text style={s.lockIcon}>🔒</Text>
            <Text style={s.lockTitle}>Contenido exclusivo</Text>
            <Text style={s.lockCreator}>{post.userName}</Text>
            <Text style={s.lockDesc}>Suscríbete a la Página Exclusiva de {post.userName} para ver este contenido</Text>
            <TouchableOpacity style={s.lockBtn} onPress={() => verPlanesSubscripcion(post)}>
              <Text style={s.lockBtnText}>Ver planes de suscripción</Text>
            </TouchableOpacity>
          </View>
          <View style={s.lockInfo}>
            <View style={s.tikAvatar}>
              {post.userFoto && post.userFoto.length > 10
                ? <Image source={{ uri: post.userFoto }} style={s.tikAvatarImg} />
                : <Text style={{ fontSize: 14 }}>{post.userEmoji || "👤"}</Text>
              }
            </View>
            <Text style={[s.tikName, { marginLeft: 8 }]}>{post.userName}</Text>
          </View>
        </View>
      );
    }

    const userReaction  = userReactions[post.id];
    const reactionEmoji = userReaction || (post.liked ? "❤️" : "🤍");
    const pickerOpen    = reactionPickerId === post.id;

    return (
      <View style={{ height: feedHeight, width: SCREEN_W, backgroundColor: post.color || "#0D0D0D" }}>
        {hasFoto
          ? post.esVideo
            ? (
              // Video — muestra thumbnail con ícono de play
              <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", backgroundColor: "#000" }]}>
                <Image source={{ uri: post.imagen }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                <View style={s.playBtn}><Text style={{ fontSize: 40 }}>▶️</Text></View>
              </View>
            )
            : <Image source={{ uri: post.imagen }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          : <View style={[StyleSheet.absoluteFill, s.tikBgPlaceholder]}>
              <Text style={s.tikBgEmoji}>{post.fgEmoji || post.userEmoji || "🍑"}</Text>
            </View>
        }
        <LinearGradient colors={["transparent", "rgba(0,0,0,0.85)"]} style={s.tikGrad} />

        {esMarca && (
          <View style={s.tikSponsorBadge}>
            <Text style={s.tikSponsorText}>🏷️ Patrocinado · {post.marca}</Text>
          </View>
        )}
        {esMiPost && esPagina && (
          <View style={[s.tikSponsorBadge, { backgroundColor: "rgba(127,119,221,0.85)" }]}>
            <Text style={s.tikSponsorText}>🔒 Exclusivo (solo tú lo ves completo)</Text>
          </View>
        )}

        <View style={s.tikInfo}>
          <View style={s.tikCreatorRow}>
            <View style={s.tikAvatar}>
              {post.userFoto && post.userFoto.length > 10
                ? <Image source={{ uri: post.userFoto }} style={s.tikAvatarImg} />
                : <Text style={{ fontSize: 16 }}>{post.userEmoji || "👤"}</Text>
              }
            </View>
            <Text style={s.tikName}>{post.userName}</Text>
            <Text style={{ color: "#E8185A", fontSize: 14 }}> ✓</Text>
            {post.hasLink && <TouchableOpacity style={s.tikExclBtn}><Text style={s.tikExclText}>Ver exclusivo</Text></TouchableOpacity>}
          </View>
          {post.tag ? <Text style={s.tikTags}>#{post.tag.toLowerCase().replace(/\s/g, "")}</Text> : null}
          {post.caption ? <Text style={s.tikCaption} numberOfLines={2}>{post.caption}</Text> : null}
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={{ color: "#fff", fontSize: 13, marginRight: 4 }}>♪</Text>
            <Text style={s.tikAudioText}>{post.userName} · GordiFans</Text>
          </View>
        </View>

        <View style={s.tikActions}>
          <TouchableOpacity style={s.tikAction}
            onPress={() => {
              if (pickerOpen) { setReactionPickerId(null); return; }
              if (userReaction) sendReaction(post.id, userReaction);
              else toggleLike(post.id);
            }}
            onLongPress={() => setReactionPickerId(pickerOpen ? null : post.id)}
            delayLongPress={400}>
            <Text style={s.tikActionIcon}>{reactionEmoji}</Text>
            <Text style={s.tikActionCount}>{fmtN(post.likes || 0)}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tikAction}
            onPress={() => Alert.alert("💬 Comentarios", "El sistema de comentarios llega próximamente. 🍑")}>
            <Text style={s.tikActionIcon}>💬</Text>
            <Text style={s.tikActionCount}>{post.comments || 0}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tikAction} onPress={() => enviarRegalo(post)}>
            <Text style={s.tikActionIcon}>🪙</Text>
            <Text style={s.tikActionCount}>Regalo</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tikAction} onPress={() => compartirPost(post)}>
            <Text style={s.tikActionIcon}>↗️</Text>
            <Text style={s.tikActionCount}>Compartir</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tikCreatorPfp} onPress={() => verPerfilCreador(post)}>
            {post.userFoto && post.userFoto.length > 10
              ? <Image source={{ uri: post.userFoto }} style={s.tikCreatorPfpImg} />
              : <Text style={{ fontSize: 16 }}>{post.userEmoji || "👤"}</Text>
            }
          </TouchableOpacity>
        </View>

        {pickerOpen && (
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setReactionPickerId(null)} activeOpacity={1}>
            <View style={s.reactionBar}>
              {REACTIONS.map(emoji => (
                <TouchableOpacity key={emoji}
                  style={[s.reactionBubble, userReaction === emoji && s.reactionBubbleActive]}
                  onPress={() => sendReaction(post.id, emoji)}>
                  <Text style={s.reactionEmoji}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // ════════════════════════════════════════════════════════
  //  SPLASH
  // ════════════════════════════════════════════════════════
  if (screen === "splash") {
    return (
      <SafeAreaView style={s.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0D0D0D" />
        <ScrollView contentContainerStyle={s.splash} showsVerticalScrollIndicator={false}>
          <Image source={LOGO} style={s.splashLogoImg} resizeMode="contain" />
          <View style={s.splashFeats}>
            <View style={s.feat}><View style={s.featIcon}><Text style={s.featIconText}>👥</Text></View><View style={s.featBody}><Text style={s.featTitle}>Comunidad real</Text><Text style={s.featSub}>Creadoras y fans que se celebran</Text></View></View>
            <View style={s.feat}><View style={s.featIcon}><Text style={s.featIconText}>🎬</Text></View><View style={s.featBody}><Text style={s.featTitle}>Contenido sin filtros</Text><Text style={s.featSub}>Baile, moda, vida, lo que quieras</Text></View></View>
            <View style={s.feat}><View style={s.featIcon}><Text style={s.featIconText}>💰</Text></View><View style={s.featBody}><Text style={s.featTitle}>Monetiza en pesos MXN</Text><Text style={s.featSub}>Gana desde el primer día</Text></View></View>
          </View>
          <TouchableOpacity style={s.btnPrimary} onPress={() => { setAuthMode("register"); setScreen("auth"); }}>
            <Text style={s.btnPrimaryText}>Crear cuenta gratis</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.btnOutline} onPress={() => { setAuthMode("login"); setScreen("auth"); }}>
            <Text style={s.btnOutlineText}>Ya tengo cuenta — Iniciar sesión</Text>
          </TouchableOpacity>
          <Text style={s.splashTerms}>+18 · Solo contenido para adultos mediante links externos verificados</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════
  //  AUTH
  // ════════════════════════════════════════════════════════
  if (screen === "auth") {
    if (showRecuperar) {
      return (
        <SafeAreaView style={s.container}>
          <StatusBar barStyle="light-content" backgroundColor="#0D0D0D" />
          <ScrollView contentContainerStyle={s.authScroll}>
            <TouchableOpacity onPress={() => setShowRecuperar(false)} style={s.authBack}><Text style={s.authBackText}>← Volver</Text></TouchableOpacity>
            <Image source={LOGO} style={s.authLogoImg} resizeMode="contain" />
            <Text style={s.authTitle}>Recuperar contraseña</Text>
            <Text style={s.label}>Correo registrado</Text>
            <TextInput style={s.input} placeholder="tu@correo.com" placeholderTextColor="#666" value={emailRecuperar} onChangeText={setEmailRecuperar} keyboardType="email-address" autoCapitalize="none" />
            <TouchableOpacity style={s.btnPrimary} onPress={handleRecuperarPassword}>
              <Text style={s.btnPrimaryText}>{loading ? "Enviando..." : "Enviar instrucciones"}</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView style={s.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0D0D0D" />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <ScrollView contentContainerStyle={s.authScroll} keyboardShouldPersistTaps="handled">
              <TouchableOpacity onPress={() => setScreen("splash")} style={s.authBack}><Text style={s.authBackText}>← Volver</Text></TouchableOpacity>
              <Image source={LOGO} style={s.authLogoImg} resizeMode="contain" />
              <Text style={s.authTitle}>{authMode === "register" ? "Crear cuenta" : "Iniciar sesión"}</Text>

              {authMode === "register" && (
                <>
                  <Text style={s.label}>¿Qué tipo de cuenta quieres?</Text>
                  <View style={s.userTypeRow}>
                    {["Usuario", "Marca"].map(t => (
                      <TouchableOpacity key={t} style={[s.userTypeBtn, userType === t && s.userTypeBtnActive]} onPress={() => setUserType(t)}>
                        <Text style={[s.userTypeBtnText, userType === t && s.userTypeBtnTextActive]}>{t === "Marca" ? "🏷️  Marca" : "👤  Usuario"}</Text>
                        <Text style={[s.userTypeDesc, userType === t && s.userTypeDescActive]}>{t === "Marca" ? "Para empresas y marcas" : "Para personas y creadoras"}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {userType === "Usuario" && (
                    <>
                      <Text style={s.label}>Tu nombre o apodo *</Text>
                      <TextInput style={s.input} placeholder="Ej. Karla Lozano" placeholderTextColor="#666" value={nombre} onChangeText={setNombre} />
                    </>
                  )}

                  {userType === "Marca" && (
                    <>
                      <View style={s.marcaInfoBox}>
                        <Text style={s.marcaInfoText}>🏷️ Las cuentas de Marca son revisadas manualmente. Te notificaremos en 24-48 horas tras verificar RFC, sitio web y datos.</Text>
                      </View>
                      <Text style={s.label}>Nombre de la empresa / marca *</Text>
                      <TextInput style={s.input} placeholder="Ej. Electrolit México S.A. de C.V." placeholderTextColor="#666" value={marcaNombre} onChangeText={setMarcaNombre} />
                      <Text style={s.label}>Nombre del contacto *</Text>
                      <TextInput style={s.input} placeholder="Nombre del responsable" placeholderTextColor="#666" value={marcaContacto} onChangeText={setMarcaContacto} />
                      <Text style={s.label}>RFC de la empresa * (12 caracteres)</Text>
                      <TextInput style={s.input} placeholder="Ej: EMX800101AB3" placeholderTextColor="#666"
                        value={marcaRFC}
                        onChangeText={t => setMarcaRFC(t.toUpperCase().replace(/[^A-ZÑ&0-9]/g, "").slice(0, 12))}
                        autoCapitalize="characters" maxLength={12} />
                      <Text style={s.labelNote}>3 letras + 6 dígitos fecha + 3 homoclave. Sin espacios.</Text>
                      <Text style={[s.label, { marginTop: 10 }]}>Sector *</Text>
                      <View style={s.sectorGrid}>
                        {SECTORES.map(sec => (
                          <TouchableOpacity key={sec.id} style={[s.sectorChip, marcaSector === sec.label && s.sectorChipActive]} onPress={() => setMarcaSector(sec.label)}>
                            <Text style={{ fontSize: 16 }}>{sec.emoji}</Text>
                            <Text style={[s.sectorChipText, marcaSector === sec.label && s.sectorChipTextActive]}>{sec.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      {marcaSector === "Otro" && (
                        <>
                          <Text style={s.label}>Especifica el sector *</Text>
                          <TextInput style={s.input} placeholder="Ej. Telecomunicaciones, Educación..." placeholderTextColor="#666" value={marcaSectorOtro} onChangeText={setMarcaSectorOtro} />
                        </>
                      )}
                      <Text style={[s.label, { marginTop: 8 }]}>Sitio web oficial *</Text>
                      <TextInput style={s.input} placeholder="www.tumarca.com.mx" placeholderTextColor="#666" value={marcaWeb} onChangeText={setMarcaWeb} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
                      <Text style={s.labelNote}>Obligatorio para verificar que la empresa es legítima.</Text>
                    </>
                  )}
                </>
              )}

              <Text style={[s.label, { marginTop: 12 }]}>Correo electrónico *</Text>
              <TextInput style={s.input} placeholder="correo@ejemplo.com" placeholderTextColor="#666" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
              <Text style={s.label}>Contraseña *</Text>
              <PasswordInput value={password} onChange={setPassword} show={showPass} onToggle={() => setShowPass(v => !v)}
                placeholder={authMode === "register" ? "Mínimo 8 caracteres" : "Tu contraseña"} />

              {authMode === "register" && password.length > 0 && (
                <View style={s.passHints}>
                  <Text style={[s.passHint, password.length >= 8 && s.passHintOk]}>{password.length >= 8 ? "✓" : "○"} 8 caracteres mínimo</Text>
                  <Text style={[s.passHint, /[A-Z]/.test(password) && s.passHintOk]}>{/[A-Z]/.test(password) ? "✓" : "○"} Una mayúscula</Text>
                  <Text style={[s.passHint, /[a-z]/.test(password) && s.passHintOk]}>{/[a-z]/.test(password) ? "✓" : "○"} Una minúscula</Text>
                  <Text style={[s.passHint, /[!@#$%^&*(),.?_\-+={}[\]|<>]/.test(password) && s.passHintOk]}>{/[!@#$%^&*(),.?_\-+={}[\]|<>]/.test(password) ? "✓" : "○"} Un carácter especial</Text>
                </View>
              )}

              <TouchableOpacity style={[s.btnPrimary, { marginTop: 8 }]} onPress={authMode === "register" ? handleRegister : handleLogin}>
                <Text style={s.btnPrimaryText}>{loading ? "Cargando..." : authMode === "register" ? "Registrarme" : "Entrar"}</Text>
              </TouchableOpacity>
              {authMode === "login" && <TouchableOpacity onPress={() => setShowRecuperar(true)}><Text style={s.recuperar}>¿Olvidaste tu contraseña?</Text></TouchableOpacity>}
              <TouchableOpacity onPress={() => { setAuthMode(authMode === "register" ? "login" : "register"); limpiarFormAuth(); }}>
                <Text style={s.authSwitch}>{authMode === "register" ? "¿Ya tienes cuenta? Inicia sesión" : "¿No tienes cuenta? Regístrate gratis"}</Text>
              </TouchableOpacity>
            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════
  //  NUEVO POST — PASO 1
  // ════════════════════════════════════════════════════════
  if (showNuevoPost && nuevoPostStep === 1) {
    return (
      <SafeAreaView style={s.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0D0D0D" />
        <View style={s.editHeader}>
          <TouchableOpacity onPress={cancelarNuevoPost}><Text style={s.editCancel}>Cancelar</Text></TouchableOpacity>
          <View style={{ alignItems: "center" }}><Text style={s.editTitle}>Nueva publicación</Text><Text style={s.editStep}>Paso 1 de 2 — Contenido</Text></View>
          <TouchableOpacity onPress={irAPaso2}><Text style={s.editSave}>Siguiente →</Text></TouchableOpacity>
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <ScrollView style={s.scroll} contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
              <TouchableOpacity style={s.imagenPickerBtn} onPress={elegirMediaPost}>
                {nuevoPostImagen
                  ? nuevoPostEsVideo
                    ? <View style={[s.imagenPreview, { backgroundColor: "#000", alignItems: "center", justifyContent: "center" }]}>
                        <Text style={{ fontSize: 60 }}>🎬</Text>
                        <Text style={{ color: "#aaa", marginTop: 8 }}>Video seleccionado</Text>
                      </View>
                    : <Image source={{ uri: nuevoPostImagen }} style={s.imagenPreview} />
                  : <View style={s.imagenPickerPlaceholder}>
                      <Text style={{ fontSize: 48 }}>📸</Text>
                      <Text style={s.imagenPickerText}>Toca para elegir</Text>
                      <Text style={s.imagenPickerSub}>📷 Fotos · 🎬 Videos (máx. 60 seg)</Text>
                    </View>
                }
              </TouchableOpacity>

              <Text style={s.label}>Categoría</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                {CATEGORIAS.map(t => (
                  <TouchableOpacity key={t} style={[s.tagBtn, nuevoPostTag === t && s.tagBtnActive]} onPress={() => setNuevoPostTag(t)}>
                    <Text style={[s.tagBtnText, nuevoPostTag === t && s.tagBtnTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <Text style={s.label}>Descripción</Text>
              <TextInput style={[s.input, { height: 100, textAlignVertical: "top" }]}
                placeholder="Describe tu post..." placeholderTextColor="#666"
                value={nuevoPostCaption} onChangeText={setNuevoPostCaption}
                multiline returnKeyType="done" blurOnSubmit onSubmitEditing={Keyboard.dismiss} />
              <View style={{ height: 40 }} />
            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════
  //  NUEVO POST — PASO 2
  // ════════════════════════════════════════════════════════
  if (showNuevoPost && nuevoPostStep === 2) {
    const marcasLista = marcasVerif.length > 0 ? marcasVerif : MARCAS_EJEMPLO;
    return (
      <SafeAreaView style={s.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0D0D0D" />
        <View style={s.editHeader}>
          <TouchableOpacity onPress={() => setNuevoPostStep(1)}><Text style={s.editCancel}>← Atrás</Text></TouchableOpacity>
          <View style={{ alignItems: "center" }}><Text style={s.editTitle}>¿Cómo publicas?</Text><Text style={s.editStep}>Paso 2 de 2</Text></View>
          <TouchableOpacity onPress={publicarPost}>
            <Text style={[s.editSave, { color: loading ? "#555" : "#E8185A" }]}>
              {loading ? (uploadProgress || "...") : "Publicar"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Barra de progreso de subida */}
        {loading && uploadProgress ? (
          <View style={s.uploadBar}>
            <Text style={s.uploadBarText}>⏫ {uploadProgress}</Text>
          </View>
        ) : null}

        <ScrollView style={s.scroll} contentContainerStyle={{ padding: 16 }}>
          <View style={s.postPreview}>
            {nuevoPostImagen
              ? nuevoPostEsVideo
                ? <View style={[s.postPreviewImg, { backgroundColor: "#000", alignItems: "center", justifyContent: "center" }]}><Text style={{ fontSize: 28 }}>🎬</Text></View>
                : <Image source={{ uri: nuevoPostImagen }} style={s.postPreviewImg} resizeMode="cover" />
              : <View style={[s.postPreviewImg, { backgroundColor: "#2a1a2e", alignItems: "center", justifyContent: "center" }]}><Text style={{ fontSize: 28 }}>📸</Text></View>
            }
            <View style={{ flex: 1 }}>
              <Text style={s.postPreviewTag}>{nuevoPostTag} {nuevoPostEsVideo ? "· 🎬 Video" : "· 📷 Foto"}</Text>
              <Text style={s.postPreviewCaption} numberOfLines={2}>{nuevoPostCaption || "Sin descripción"}</Text>
            </View>
          </View>

          <Text style={s.tipoLabel}>Selecciona cómo publicar:</Text>

          <TouchableOpacity style={[s.tipoCard, nuevoPostTipo === "publico" && s.tipoCardActivePink]} onPress={() => setNuevoPostTipo("publico")}>
            <View style={s.tipoCardHead}>
              <View style={[s.tipoIcon, { backgroundColor: "rgba(232,24,90,0.12)" }]}><Text style={{ fontSize: 20 }}>🌍</Text></View>
              <View style={{ flex: 1 }}><Text style={s.tipoTitle}>Público</Text><Text style={s.tipoDesc}>Aparece en el feed de todos</Text></View>
              <View style={s.tipoBadge}><Text style={s.tipoBadgeText}>Gratis</Text></View>
            </View>
            {nuevoPostTipo === "publico" && (
              <View style={s.tipoDetail}>
                <Text style={s.tipoDetailItem}>✓  Llega a toda la comunidad</Text>
                <Text style={s.tipoDetailItem}>✓  Fans pueden enviarte regalos (🪙)</Text>
                <Text style={s.tipoDetailItem}>✓  Acumula Creator Rewards</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={[s.tipoCard, nuevoPostTipo === "marca" && s.tipoCardActiveGold]} onPress={() => setNuevoPostTipo("marca")}>
            <View style={s.tipoCardHead}>
              <View style={[s.tipoIcon, { backgroundColor: "rgba(245,167,35,0.12)" }]}><Text style={{ fontSize: 20 }}>🏷️</Text></View>
              <View style={{ flex: 1 }}><Text style={s.tipoTitle}>Con marca patrocinadora</Text><Text style={s.tipoDesc}>Conecta con marcas autorizadas</Text></View>
              <View style={[s.tipoBadge, { backgroundColor: "rgba(245,167,35,0.15)" }]}><Text style={[s.tipoBadgeText, { color: "#F5A623" }]}>Capa 1</Text></View>
            </View>
            {nuevoPostTipo === "marca" && (
              <View style={s.tipoDetail}>
                <Text style={[s.tipoDetailItem, { color: "#F5A623", marginBottom: 10 }]}>Elige la marca:</Text>
                <View style={s.marcaGrid}>
                  {marcasLista.map((m, i) => (
                    <TouchableOpacity key={m.id || i} style={[s.marcaChip, nuevoPostMarca === m.nombre && s.marcaChipActive]} onPress={() => setNuevoPostMarca(m.nombre)}>
                      <Text style={{ fontSize: 18 }}>{m.emoji || "🏷️"}</Text>
                      <Text style={[s.marcaChipText, nuevoPostMarca === m.nombre && s.marcaChipTextActive]} numberOfLines={1}>{m.nombre}</Text>
                      <Text style={s.marcaChipCat}>{m.sector || m.categoria}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={[s.tipoDetailItem, { color: "#555", marginTop: 10, fontSize: 11 }]}>⏳ El post espera aprobación de la marca antes de publicarse</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.tipoCard, nuevoPostTipo === "pagina" && s.tipoCardActivePurple]}
            onPress={() => {
              if (!perfil?.capa2Active) { Alert.alert("Capa 2 no activa", "Ve a tu Perfil y activa tu Página Exclusiva primero."); return; }
              setNuevoPostTipo("pagina");
            }}>
            <View style={s.tipoCardHead}>
              <View style={[s.tipoIcon, { backgroundColor: "rgba(127,119,221,0.12)" }]}><Text style={{ fontSize: 20 }}>🔒</Text></View>
              <View style={{ flex: 1 }}><Text style={s.tipoTitle}>Mi Página Exclusiva</Text><Text style={s.tipoDesc}>{perfil?.capa2Active ? "Solo para suscriptores de pago" : "Actívala desde tu Perfil"}</Text></View>
              <View style={[s.tipoBadge, { backgroundColor: "rgba(127,119,221,0.15)" }]}><Text style={[s.tipoBadgeText, { color: "#7F77DD" }]}>Capa 2</Text></View>
            </View>
            {!perfil?.capa2Active && <View style={s.tipoDetail}><Text style={[s.tipoDetailItem, { color: "#555" }]}>🔓  Ve a Perfil → Activar Página Exclusiva</Text></View>}
            {nuevoPostTipo === "pagina" && perfil?.capa2Active && (
              <View style={s.tipoDetail}>
                <View style={s.capa2ContentNote}>
                  <Text style={s.capa2ContentNoteText}>⚠️ Solo contenido sugerente/sexy. El contenido explícito viola las políticas de App Store y Play Store.</Text>
                </View>
                <Text style={[s.tipoDetailItem, { color: "#7F77DD", marginBottom: 10 }]}>¿Para qué suscriptores?</Text>
                {TIERS.map(t => (
                  <TouchableOpacity key={t.id} style={s.tierRow} onPress={() => setNuevoPostTier(t.id)}>
                    <View style={s.tierDot} />
                    <View style={{ flex: 1 }}><Text style={s.tierLabel}>{t.label} · {t.precio}</Text><Text style={s.tierDesc}>{t.desc}</Text></View>
                    {nuevoPostTier === t.id && <Text style={{ color: "#7F77DD" }}>✓</Text>}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </TouchableOpacity>
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════
  //  EDITAR PERFIL
  // ════════════════════════════════════════════════════════
  if (editando) {
    return (
      <SafeAreaView style={s.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0D0D0D" />
        <View style={s.editHeader}>
          <TouchableOpacity onPress={() => setEditando(false)}><Text style={s.editCancel}>Cancelar</Text></TouchableOpacity>
          <Text style={s.editTitle}>Editar perfil</Text>
          <TouchableOpacity onPress={handleGuardarPerfil}><Text style={s.editSave}>{loading ? "..." : "Guardar"}</Text></TouchableOpacity>
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <ScrollView style={s.scroll} contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
              <TouchableOpacity style={s.editAvatarWrap} onPress={elegirFotoPerfil}>
                {perfil?.fotoPerfil
                  ? <Image source={{ uri: perfil.fotoPerfil }} style={s.editAvatarImg} />
                  : <Text style={s.editAvatarEmoji}>{perfil?.emoji || "👤"}</Text>
                }
                <View style={s.editAvatarOverlay}>
                  <Text style={{ color: "white", fontSize: 11, fontWeight: "700" }}>
                    {loading ? uploadProgress || "Subiendo..." : "Cambiar foto"}
                  </Text>
                </View>
              </TouchableOpacity>
              <Text style={s.label}>Nombre o apodo</Text>
              <TextInput style={s.input} value={editNombre} onChangeText={setEditNombre} placeholderTextColor="#666" placeholder="Tu nombre" />
              <Text style={s.label}>Biografía</Text>
              <TextInput style={[s.input, { height: 90, textAlignVertical: "top" }]} value={editBio} onChangeText={setEditBio} placeholderTextColor="#666" placeholder="Cuéntanos sobre ti..." multiline />
              <Text style={s.label}>Ubicación</Text>
              <TextInput style={s.input} value={editUbicacion} onChangeText={setEditUbicacion} placeholderTextColor="#666" placeholder="Ciudad, Estado" />
              <Text style={s.label}>Link de contenido exclusivo</Text>
              <TextInput style={s.input} value={editLink} onChangeText={setEditLink} placeholderTextColor="#666" placeholder="https://onlyfans.com/tu_usuario" autoCapitalize="none" autoCorrect={false} />
              <Text style={s.labelNote}>Aparecerá en tu perfil público.</Text>
              <View style={{ height: 40 }} />
            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════
  //  MAIN APP
  // ════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0D0D0D" />
      <View style={s.topbar}>
        <Text style={s.logo}><Text style={s.splashLogoG}>Gordi</Text><Text style={s.splashLogoF}>Fans</Text></Text>
        <View style={s.topIcons}>
          <TouchableOpacity style={s.iconBtn}><Text style={s.iconText}>🔔</Text></TouchableOpacity>
          <TouchableOpacity style={s.iconBtn} onPress={handleLogout}><Text style={s.iconText}>🚪</Text></TouchableOpacity>
        </View>
      </View>

      {activeNav === "home" && (
        <View style={s.feedTabs}>
          <TouchableOpacity style={s.feedTab} onPress={() => setFeedTab("siguiendo")}><Text style={[s.feedTabText, feedTab === "siguiendo" && s.feedTabActive]}>Siguiendo</Text></TouchableOpacity>
          <TouchableOpacity style={s.feedTab} onPress={() => setFeedTab("paraTi")}><Text style={[s.feedTabText, feedTab === "paraTi" && s.feedTabActive]}>Para ti</Text></TouchableOpacity>
        </View>
      )}

      {activeNav === "home" && (
        <View style={{ flex: 1, backgroundColor: "#000" }} onLayout={e => setFeedHeight(e.nativeEvent.layout.height)}>
          {feedHeight > 0 && (
            <FlatList
              data={posts.length > 0 ? posts : SAMPLE_FEED}
              keyExtractor={(item, index) => item.id || String(index)}
              renderItem={renderFeedItem}
              pagingEnabled
              showsVerticalScrollIndicator={false}
              getItemLayout={(_, index) => ({ length: feedHeight, offset: feedHeight * index, index })}
            />
          )}
        </View>
      )}

      {activeNav === "explore" && (
        <ScrollView style={s.scroll}>
          <View style={{ padding: 14 }}><View style={s.searchBar}><Text style={s.searchText}>🔍 Buscar creadoras...</Text></View></View>
          <Text style={s.sectionTitle}>🔥 Tendencias</Text>
          <View style={s.exploreGrid}>
            {EXPLORE.map((c, i) => (
              <View key={i} style={s.exploreCard}>
                <View style={s.exploreImg}><Text style={{ fontSize: 48 }}>{c.emoji}</Text></View>
                <View style={{ padding: 10 }}><Text style={s.exploreName}>{c.name}</Text><Text style={s.exploreSubs}>{c.subs} seguidores · {c.tag}</Text></View>
                <TouchableOpacity style={s.followBtn}><Text style={s.followBtnText}>Seguir</Text></TouchableOpacity>
              </View>
            ))}
          </View>
          <View style={{ height: 90 }} />
        </ScrollView>
      )}

      {activeNav === "profile" && (
        <ScrollView style={s.scroll}>
          <View style={s.profileHero} />
          <TouchableOpacity style={s.profileAvatarWrap} onPress={elegirFotoPerfil}>
            {perfil?.fotoPerfil
              ? <Image source={{ uri: perfil.fotoPerfil }} style={s.profileAvatarImg} />
              : <Text style={s.profileAvatarEmoji}>{perfil?.emoji || "👤"}</Text>
            }
          </TouchableOpacity>
          <View style={s.profileBody}>
            <Text style={s.profileName}>
              {perfil?.userType === "Marca" ? (perfil?.nombreMarca || perfil?.nombre) : (perfil?.nombre || "Mi Perfil")}{" "}
              <Text style={s.verified}>{perfil?.userType === "Marca" ? "🏷️" : "✦"}</Text>
            </Text>
            <Text style={s.profileHandle}>@{perfil?.nombre?.toLowerCase().replace(/ /g, "") || "usuario"} · {perfil?.userType || "Usuario"}</Text>
            {perfil?.userType === "Marca" && perfil?.sector && <Text style={s.profileSector}>Sector: {perfil.sector}</Text>}
            {perfil?.bio ? <Text style={s.profileBio}>{perfil.bio}</Text> : <Text style={s.profileBioEmpty}>Agrega una biografía...</Text>}
            {perfil?.ubicacion ? <Text style={s.profileUbicacion}>📍 {perfil.ubicacion}</Text> : null}
            <View style={s.profileStats}>
              <View style={s.stat}><Text style={s.statNum}>{perfil?.seguidores || 0}</Text><Text style={s.statLabel}>Seguidores</Text></View>
              <View style={s.stat}><Text style={s.statNum}>{perfil?.siguiendo  || 0}</Text><Text style={s.statLabel}>Siguiendo</Text></View>
              <View style={s.stat}><Text style={s.statNum}>{perfil?.posts     || 0}</Text><Text style={s.statLabel}>Posts</Text></View>
              <View style={s.stat}><Text style={s.statNum}>${perfil?.ganado   || 0}</Text><Text style={s.statLabel}>Ganado</Text></View>
            </View>

            {creatorReviewSummary.totalCount > 0 && (
              <View style={s.reviewSummary}>
                <Text style={s.reviewSummaryTitle}>📦 Estado de publicaciones</Text>
                <View style={s.reviewSummaryGrid}>
                  <View style={s.reviewSummaryPill}>
                    <Text style={s.reviewSummaryNum}>{creatorReviewSummary.approvedCount}</Text>
                    <Text style={s.reviewSummaryLabel}>Aprobados</Text>
                  </View>
                  <View style={[s.reviewSummaryPill, s.reviewSummaryPillPending]}>
                    <Text style={s.reviewSummaryNum}>{creatorReviewSummary.pendingCount}</Text>
                    <Text style={s.reviewSummaryLabel}>Pendientes</Text>
                  </View>
                </View>
                {creatorReviewSummary.pendingCount > 0 && (
                  <Text style={s.reviewSummaryNote}>Tienes {creatorReviewSummary.pendingCount} publicación(es) en revisión. Se mostrará cuando el equipo la apruebe.</Text>
                )}
              </View>
            )}

            {moderationQueue.length > 0 && (
              <View style={s.creatorPostsPanel}>
                <Text style={s.creatorPostsTitle}>⏳ Publicaciones pendientes</Text>
                {moderationQueue.map(post => (
                  <View key={post.id || `${post.userId}-${post.creadoEn}`} style={s.creatorPostRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.creatorPostCaption} numberOfLines={2}>{post.caption || "Sin descripción"}</Text>
                      <Text style={s.creatorPostMeta}>{post.tipo === "pagina" ? "Página exclusiva" : post.tipo === "marca" ? "Marca / patrocinado" : "Público"}</Text>
                    </View>
                    <View style={s.creatorActionGroup}>
                      <TouchableOpacity style={s.creatorActionApprove} onPress={() => aprobarPublicacionPendiente(post.id)}>
                        <Text style={s.creatorActionText}>Aprobar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={s.creatorActionReject} onPress={() => rechazarPublicacionPendiente(post.id)}>
                        <Text style={s.creatorActionText}>Rechazar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {creatorPosts.length > 0 && (
              <View style={s.creatorPostsPanel}>
                <Text style={s.creatorPostsTitle}>🧾 Mis publicaciones</Text>
                <View style={s.reviewFilterRow}>
                  {['all', 'pending', 'published', 'rejected'].map(filter => (
                    <TouchableOpacity
                      key={filter}
                      style={[s.reviewFilterChip, reviewFilter === filter && s.reviewFilterChipActive]}
                      onPress={() => setReviewFilter(filter)}
                    >
                      <Text style={[s.reviewFilterText, reviewFilter === filter && s.reviewFilterTextActive]}>
                        {filter === 'all' ? 'Todas' : filter === 'pending' ? 'Pendientes' : filter === 'published' ? 'Aprobadas' : 'Rechazadas'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {filteredCreatorPosts.length === 0 && (
                  <Text style={s.creatorEmptyText}>No hay publicaciones en este estado.</Text>
                )}
                {filteredCreatorPosts.map(post => {
                  const postStatusKey = getPostStatusKey(post);
                  const statusText = getReviewLabel(post);
                  const statusStyle = postStatusKey === "pending" ? s.creatorPostStatusPending : postStatusKey === "rejected" ? s.creatorPostStatusRejected : s.creatorPostStatusPublished;
                  return (
                    <View key={post.id || `${post.userId}-${post.creadoEn}`} style={s.creatorPostRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.creatorPostCaption} numberOfLines={2}>{post.caption || "Sin descripción"}</Text>
                        <Text style={s.creatorPostMeta}>{post.tipo === "pagina" ? "Página exclusiva" : post.tipo === "marca" ? "Marca / patrocinado" : "Público"}</Text>
                      </View>
                      <View style={[s.creatorPostStatus, statusStyle]}>
                        <Text style={s.creatorPostStatusText}>{statusText}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            <View style={s.profileActions}>
              <TouchableOpacity style={s.btnPrimary} onPress={abrirEdicion}>
                <Text style={s.btnPrimaryText}>✏️ Editar perfil</Text>
              </TouchableOpacity>
            </View>
            {perfil?.userType !== "Marca" && !perfil?.capa2Active && (
              <TouchableOpacity style={s.capa2Banner} onPress={activarCapa2}>
                <View style={{ flex: 1 }}>
                  <Text style={s.capa2BannerTitle}>🔒 Activa tu Página Exclusiva</Text>
                  <Text style={s.capa2BannerDesc}>Cobra suscripciones · Vende contenido · DMs de pago</Text>
                </View>
                <Text style={s.capa2BannerArrow}>→</Text>
              </TouchableOpacity>
            )}
            {perfil?.userType !== "Marca" && perfil?.capa2Active && (
              <View style={s.capa2ActiveBadge}>
                <Text style={s.capa2ActiveText}>🔒  Página Exclusiva activa</Text>
              </View>
            )}
            {perfil?.link
              ? <View style={s.profileLink}><Text style={s.profileLinkText}>🔗 {perfil.link}</Text></View>
              : <TouchableOpacity style={s.profileLinkEmpty} onPress={abrirEdicion}>
                  <Text style={s.profileLinkEmptyText}>+ Agrega tu link de contenido exclusivo</Text>
                </TouchableOpacity>
            }
          </View>
          <View style={{ height: 90 }} />
        </ScrollView>
      )}

      <View style={s.bottomNav}>
        <TouchableOpacity style={s.navItem} onPress={() => setActiveNav("home")}>
          <Text style={s.navIcon}>🏠</Text><Text style={[s.navLabel, activeNav === "home" && s.navActive]}>Inicio</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.navItem} onPress={() => setActiveNav("explore")}>
          <Text style={s.navIcon}>🔍</Text><Text style={[s.navLabel, activeNav === "explore" && s.navActive]}>Explorar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.navPostBtn} onPress={() => setShowNuevoPost(true)}>
          <Text style={s.navPostText}>＋</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.navItem}>
          <Text style={s.navIcon}>🔔</Text><Text style={s.navLabel}>Alertas</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.navItem} onPress={() => setActiveNav("profile")}>
          <Text style={s.navIcon}>👤</Text><Text style={[s.navLabel, activeNav === "profile" && s.navActive]}>Perfil</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ══════════════════════════════════════════════════════════
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0D0D0D" },

  // Splash
  splash:        { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 28, paddingTop: 40, paddingBottom: 40 },
  splashLogoImg: { width: 260, height: 364, alignSelf: "center", marginBottom: 20 },
  splashFeats:   { width: "100%", marginBottom: 32 },
  feat:          { flexDirection: "row", alignItems: "flex-start", gap: 14, marginBottom: 18 },
  featIcon:      { width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(232,24,90,0.12)", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  featIconText:  { fontSize: 20 },
  featBody:      { flex: 1 },
  featTitle:     { fontSize: 15, fontWeight: "600", color: "#F5F0EB", marginBottom: 2 },
  featSub:       { fontSize: 13, color: "#666" },
  splashTerms:   { fontSize: 11, color: "#444", textAlign: "center", marginTop: 16, lineHeight: 18 },

  // Auth
  authLogoImg:  { width: 140, height: 196, alignSelf: "center", marginBottom: 8 },
  authScroll:   { flexGrow: 1, padding: 24, paddingTop: 50 },
  authBack:     { marginBottom: 24 },
  authBackText: { color: "#666", fontSize: 15 },
  authTitle:    { fontSize: 22, fontWeight: "600", color: "#F5F0EB", textAlign: "center", marginBottom: 28 },
  authSwitch:   { color: "#E8185A", textAlign: "center", marginTop: 20, fontSize: 14 },
  recuperar:    { color: "#888", textAlign: "center", marginTop: 12, fontSize: 13 },

  // Botones
  btnPrimary:     { width: "100%", backgroundColor: "#E8185A", borderRadius: 16, padding: 16, alignItems: "center", marginBottom: 12 },
  btnPrimaryText: { color: "white", fontSize: 16, fontWeight: "700" },
  btnOutline:     { width: "100%", borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 16, padding: 16, alignItems: "center", marginBottom: 20 },
  btnOutlineText: { color: "#F5F0EB", fontSize: 16 },

  // Tipo usuario
  userTypeRow:           { flexDirection: "row", gap: 10, marginBottom: 20 },
  userTypeBtn:           { flex: 1, borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 14, padding: 14, alignItems: "center" },
  userTypeBtnActive:     { borderColor: "#E8185A", backgroundColor: "rgba(232,24,90,0.08)" },
  userTypeBtnText:       { color: "#888", fontSize: 14, fontWeight: "700", marginBottom: 4 },
  userTypeBtnTextActive: { color: "#E8185A" },
  userTypeDesc:          { color: "#555", fontSize: 11, textAlign: "center" },
  userTypeDescActive:    { color: "rgba(232,24,90,0.7)" },

  // Registro Marca
  marcaInfoBox:        { backgroundColor: "rgba(245,167,35,0.08)", borderWidth: 1, borderColor: "rgba(245,167,35,0.2)", borderRadius: 10, padding: 12, marginBottom: 16 },
  marcaInfoText:       { fontSize: 12, color: "#aaa", lineHeight: 18 },
  sectorGrid:          { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  sectorChip:          { borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 10, padding: 10, alignItems: "center", minWidth: "30%", flex: 1 },
  sectorChipActive:    { borderColor: "#F5A623", backgroundColor: "rgba(245,167,35,0.1)" },
  sectorChipText:      { fontSize: 11, color: "#666", marginTop: 4, textAlign: "center" },
  sectorChipTextActive:{ color: "#F5A623", fontWeight: "600" },

  // Password hints
  passHints:  { backgroundColor: "#1A1A1A", borderRadius: 10, padding: 12, marginBottom: 14, gap: 6 },
  passHint:   { fontSize: 12, color: "#555" },
  passHintOk: { color: "#4CAF50" },

  // Inputs
  label:     { fontSize: 13, color: "#888", marginBottom: 8, marginTop: 4 },
  labelNote: { fontSize: 11, color: "#555", marginTop: -10, marginBottom: 14, lineHeight: 16 },
  input:     { backgroundColor: "#1A1A1A", borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 14, padding: 14, color: "#F5F0EB", fontSize: 15, marginBottom: 14 },

  // Edit header
  editHeader:        { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: "#2A2A2A" },
  editTitle:         { fontSize: 15, fontWeight: "700", color: "#F5F0EB" },
  editStep:          { fontSize: 10, color: "#555", textAlign: "center" },
  editCancel:        { fontSize: 15, color: "#888" },
  editSave:          { fontSize: 15, color: "#E8185A", fontWeight: "700" },
  editAvatarWrap:    { width: 90, height: 90, borderRadius: 45, backgroundColor: "#1A1A1A", alignItems: "center", justifyContent: "center", alignSelf: "center", marginBottom: 24, borderWidth: 2, borderColor: "#E8185A", overflow: "hidden" },
  editAvatarImg:     { width: 90, height: 90, borderRadius: 45 },
  editAvatarEmoji:   { fontSize: 40 },
  editAvatarOverlay: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.5)", padding: 4, alignItems: "center" },

  // Upload progress
  uploadBar:     { backgroundColor: "rgba(232,24,90,0.15)", padding: 8, alignItems: "center", borderBottomWidth: 1, borderBottomColor: "rgba(232,24,90,0.2)" },
  uploadBarText: { color: "#E8185A", fontSize: 13, fontWeight: "600" },

  // Nuevo post
  imagenPickerBtn:         { width: "100%", aspectRatio: 4/5, borderRadius: 16, overflow: "hidden", marginBottom: 12, borderWidth: 1, borderColor: "#2A2A2A" },
  imagenPreview:           { width: "100%", height: "100%" },
  imagenPickerPlaceholder: { flex: 1, backgroundColor: "#1A1A1A", alignItems: "center", justifyContent: "center", gap: 8 },
  imagenPickerText:        { color: "#666", fontSize: 14 },
  imagenPickerSub:         { color: "#444", fontSize: 11 },
  tagBtn:                  { borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, marginRight: 8 },
  tagBtnActive:            { borderColor: "#E8185A", backgroundColor: "rgba(232,24,90,0.1)" },
  tagBtnText:              { color: "#888", fontSize: 13 },
  tagBtnTextActive:        { color: "#E8185A" },

  // Paso 2
  postPreview:        { flexDirection: "row", gap: 12, backgroundColor: "#1A1A1A", borderRadius: 12, padding: 12, marginBottom: 16, alignItems: "center" },
  postPreviewImg:     { width: 56, height: 70, borderRadius: 8 },
  postPreviewTag:     { fontSize: 11, color: "#E8185A", fontWeight: "600", marginBottom: 4 },
  postPreviewCaption: { fontSize: 13, color: "#888" },
  tipoLabel:          { fontSize: 12, color: "#555", marginBottom: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  tipoCard:             { backgroundColor: "#141414", borderWidth: 1.5, borderColor: "#2A2A2A", borderRadius: 14, padding: 14, marginBottom: 10 },
  tipoCardActivePink:   { borderColor: "#E8185A", backgroundColor: "rgba(232,24,90,0.05)" },
  tipoCardActiveGold:   { borderColor: "#F5A623", backgroundColor: "rgba(245,167,35,0.05)" },
  tipoCardActivePurple: { borderColor: "#7F77DD", backgroundColor: "rgba(127,119,221,0.05)" },
  tipoCardHead:         { flexDirection: "row", alignItems: "center", gap: 12 },
  tipoIcon:             { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  tipoTitle:            { fontSize: 14, fontWeight: "700", color: "#F5F0EB", marginBottom: 2 },
  tipoDesc:             { fontSize: 12, color: "#666" },
  tipoBadge:            { backgroundColor: "rgba(232,24,90,0.15)", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  tipoBadgeText:        { fontSize: 11, color: "#E8185A", fontWeight: "700" },
  tipoDetail:           { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#2A2A2A" },
  tipoDetailItem:       { fontSize: 13, color: "#888", marginBottom: 4 },
  marcaGrid:            { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  marcaChip:            { borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 10, padding: 10, alignItems: "center", minWidth: "28%", flex: 1 },
  marcaChipActive:      { borderColor: "#F5A623", backgroundColor: "rgba(245,167,35,0.1)" },
  marcaChipText:        { fontSize: 11, color: "#888", fontWeight: "600", marginTop: 4, textAlign: "center" },
  marcaChipTextActive:  { color: "#F5A623" },
  marcaChipCat:         { fontSize: 10, color: "#555", marginTop: 2, textAlign: "center" },
  tierRow:       { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#1e1e1e" },
  tierDot:       { width: 8, height: 8, borderRadius: 4, backgroundColor: "#7F77DD" },
  tierLabel:     { fontSize: 13, fontWeight: "600", color: "#F5F0EB" },
  tierDesc:      { fontSize: 11, color: "#666", marginTop: 1 },
  capa2ContentNote:     { backgroundColor: "rgba(255,170,0,0.1)", borderRadius: 8, padding: 10, marginBottom: 12, borderWidth: 1, borderColor: "rgba(255,170,0,0.2)" },
  capa2ContentNoteText: { fontSize: 11, color: "#aaa", lineHeight: 17 },

  // Top bar
  topbar:     { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14, borderBottomWidth: 1, borderBottomColor: "#2A2A2A" },
  logo:       { fontSize: 22, fontWeight: "900" },
  splashLogoG:{ color: "#E8185A" },
  splashLogoF:{ color: "#F5A623", fontStyle: "italic" },
  topIcons:   { flexDirection: "row", gap: 16 },
  iconBtn:    { padding: 4 },
  iconText:   { fontSize: 22 },
  scroll:     { flex: 1 },

  // Feed tabs
  feedTabs:     { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#1a1a1a" },
  feedTab:      { flex: 1, paddingVertical: 10, alignItems: "center" },
  feedTabText:  { fontSize: 14, color: "#555", fontWeight: "500" },
  feedTabActive:{ color: "#fff", fontWeight: "700", borderBottomWidth: 2, borderBottomColor: "#E8185A", paddingBottom: 8 },

  // TikTok feed
  tikBgPlaceholder: { alignItems: "center", justifyContent: "center" },
  tikBgEmoji:       { fontSize: 130, opacity: 0.12 },
  tikGrad:          { position: "absolute", bottom: 0, left: 0, right: 0, height: "60%" },
  tikSponsorBadge:  { position: "absolute", top: 14, left: 14, backgroundColor: "rgba(245,167,35,0.85)", borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
  tikSponsorText:   { fontSize: 11, color: "#0D0D0D", fontWeight: "700" },
  tikInfo:          { position: "absolute", bottom: 72, left: 14, right: 74 },
  tikCreatorRow:    { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6, flexWrap: "wrap" },
  tikAvatar:        { width: 32, height: 32, borderRadius: 16, backgroundColor: "#2a1a2e", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#fff", overflow: "hidden", flexShrink: 0 },
  tikAvatarImg:     { width: 32, height: 32, borderRadius: 16 },
  tikName:          { fontSize: 14, fontWeight: "700", color: "#fff" },
  tikTags:          { fontSize: 12, color: "rgba(255,255,255,0.65)", marginBottom: 4 },
  tikCaption:       { fontSize: 13, color: "rgba(255,255,255,0.9)", lineHeight: 20, marginBottom: 6 },
  tikAudioText:     { fontSize: 12, color: "rgba(255,255,255,0.65)" },
  tikExclBtn:       { backgroundColor: "#E8185A", borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2 },
  tikExclText:      { fontSize: 10, color: "#fff", fontWeight: "700" },
  tikActions:       { position: "absolute", bottom: 72, right: 10, alignItems: "center", gap: 18 },
  tikAction:        { alignItems: "center", gap: 3 },
  tikActionIcon:    { fontSize: 28 },
  tikActionCount:   { fontSize: 11, color: "#fff", textAlign: "center" },
  tikCreatorPfp:    { width: 38, height: 38, borderRadius: 19, backgroundColor: "#1a1a1a", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff", overflow: "hidden" },
  tikCreatorPfpImg: { width: 38, height: 38, borderRadius: 19 },
  playBtn:          { position: "absolute", backgroundColor: "rgba(0,0,0,0.5)", borderRadius: 40, padding: 12 },

  // Reaction picker
  reactionBar:          { position: "absolute", right: 58, bottom: 280, flexDirection: "row", backgroundColor: "rgba(12,12,12,0.97)", borderRadius: 32, paddingHorizontal: 10, paddingVertical: 8, gap: 6, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", elevation: 16 },
  reactionBubble:       { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  reactionBubbleActive: { backgroundColor: "rgba(255,255,255,0.15)" },
  reactionEmoji:        { fontSize: 26 },

  // Capa 2 lock
  lockCard:    { backgroundColor: "#1a1a2e", borderRadius: 20, padding: 28, alignItems: "center", width: "80%", borderWidth: 1, borderColor: "rgba(127,119,221,0.3)" },
  lockIcon:    { fontSize: 48, marginBottom: 12 },
  lockTitle:   { fontSize: 17, fontWeight: "700", color: "#F5F0EB", marginBottom: 4 },
  lockCreator: { fontSize: 14, color: "#7F77DD", marginBottom: 8 },
  lockDesc:    { fontSize: 13, color: "#888", textAlign: "center", lineHeight: 20, marginBottom: 16 },
  lockBtn:     { backgroundColor: "#7F77DD", borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10 },
  lockBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  lockInfo:    { position: "absolute", bottom: 72, left: 14, flexDirection: "row", alignItems: "center" },

  // Explorar
  searchBar:     { backgroundColor: "#1A1A1A", borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#2A2A2A" },
  searchText:    { color: "#666", fontSize: 14 },
  sectionTitle:  { fontSize: 13, color: "#888", fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", paddingHorizontal: 16, marginBottom: 12, marginTop: 4 },
  exploreGrid:   { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 12, gap: 10 },
  exploreCard:   { width: "47%", backgroundColor: "#1A1A1A", borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: "#2A2A2A" },
  exploreImg:    { width: "100%", aspectRatio: 3/4, backgroundColor: "#2a1a2e", alignItems: "center", justifyContent: "center" },
  exploreName:   { fontSize: 13, fontWeight: "600", color: "#F5F0EB" },
  exploreSubs:   { fontSize: 11, color: "#888", marginTop: 2 },
  followBtn:     { margin: 10, backgroundColor: "#E8185A", borderRadius: 10, padding: 8, alignItems: "center" },
  followBtnText: { color: "white", fontSize: 12, fontWeight: "700" },

  // Perfil
  profileHero:          { height: 120, backgroundColor: "#2a0a1e" },
  profileAvatarWrap:    { width: 80, height: 80, borderRadius: 40, backgroundColor: "#1A1A1A", alignItems: "center", justifyContent: "center", marginTop: -40, marginLeft: 20, borderWidth: 3, borderColor: "#E8185A", overflow: "hidden" },
  profileAvatarImg:     { width: 80, height: 80, borderRadius: 40 },
  profileAvatarEmoji:   { fontSize: 38 },
  profileBody:          { padding: 20 },
  profileName:          { fontSize: 22, fontWeight: "700", color: "#F5F0EB" },
  verified:             { color: "#E8185A" },
  profileHandle:        { fontSize: 13, color: "#888", marginTop: 2 },
  profileSector:        { fontSize: 12, color: "#F5A623", marginTop: 4 },
  profileBio:           { fontSize: 13, color: "#F5F0EBbb", marginTop: 10, lineHeight: 20 },
  profileBioEmpty:      { fontSize: 13, color: "#444", marginTop: 10, fontStyle: "italic" },
  profileUbicacion:     { fontSize: 12, color: "#888", marginTop: 6 },
  profileStats:         { flexDirection: "row", gap: 20, marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: "#2A2A2A" },
  stat:                 { alignItems: "center" },
  statNum:              { fontSize: 18, fontWeight: "700", color: "#F5F0EB" },
  statLabel:            { fontSize: 11, color: "#888", marginTop: 2 },
  reviewSummary:        { marginTop: 18, backgroundColor: "rgba(127,119,221,0.08)", borderWidth: 1, borderColor: "rgba(127,119,221,0.2)", borderRadius: 14, padding: 14 },
  reviewSummaryTitle:   { fontSize: 13, fontWeight: "700", color: "#D5CCFF", marginBottom: 10 },
  reviewSummaryGrid:    { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  reviewSummaryPill:     { flex: 1, backgroundColor: "rgba(255,255,255,0.04)", borderRadius: 12, paddingVertical: 12, paddingHorizontal: 10, alignItems: "center" },
  reviewSummaryPillPending: { backgroundColor: "rgba(232,24,90,0.12)" },
  reviewSummaryNum:     { fontSize: 20, fontWeight: "700", color: "#F5F0EB" },
  reviewSummaryLabel:   { fontSize: 11, color: "#AAA", marginTop: 2 },
  reviewSummaryNote:     { marginTop: 10, fontSize: 12, color: "#C9B7FF", lineHeight: 18 },
  creatorPostsPanel:    { marginTop: 18, backgroundColor: "rgba(255,255,255,0.02)", borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 14, padding: 12 },
  creatorPostsTitle:    { fontSize: 13, fontWeight: "700", color: "#F5F0EB", marginBottom: 10 },
  reviewFilterRow:       { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  reviewFilterChip:      { backgroundColor: "rgba(255,255,255,0.03)", borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  reviewFilterChipActive:{ backgroundColor: "rgba(127,119,221,0.18)", borderColor: "rgba(127,119,221,0.5)" },
  reviewFilterText:      { color: "#AAA", fontSize: 10, fontWeight: "700" },
  reviewFilterTextActive:{ color: "#F5F0EB" },
  creatorPostRow:       { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.02)", borderRadius: 10, padding: 10, marginBottom: 8 },
  creatorPostCaption:   { color: "#F5F0EB", fontSize: 12, marginBottom: 4 },
  creatorPostMeta:      { color: "#888", fontSize: 11 },
  creatorActionGroup:   { marginLeft: 10, gap: 6 },
  creatorActionApprove: { backgroundColor: "rgba(127,119,221,0.2)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  creatorActionReject:  { backgroundColor: "rgba(232,24,90,0.18)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  creatorActionText:    { color: "#F5F0EB", fontSize: 10, fontWeight: "700" },
  creatorPostStatus:    { marginLeft: 10, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 999 },
  creatorPostStatusPublished: { backgroundColor: "rgba(127,119,221,0.15)" },
  creatorPostStatusPending: { backgroundColor: "rgba(232,24,90,0.18)" },
  creatorPostStatusRejected: { backgroundColor: "rgba(255,153,0,0.18)" },
  creatorPostStatusText: { color: "#F5F0EB", fontSize: 10, fontWeight: "700" },
  creatorEmptyText:      { color: "#888", fontSize: 12, marginBottom: 8 },
  profileActions:       { marginTop: 16 },
  capa2Banner:          { marginTop: 14, backgroundColor: "rgba(127,119,221,0.08)", borderWidth: 1, borderColor: "rgba(127,119,221,0.3)", borderRadius: 12, padding: 14, flexDirection: "row", alignItems: "center" },
  capa2BannerTitle:     { fontSize: 14, fontWeight: "700", color: "#7F77DD", marginBottom: 4 },
  capa2BannerDesc:      { fontSize: 12, color: "#666" },
  capa2BannerArrow:     { fontSize: 20, color: "#7F77DD", marginLeft: 8 },
  capa2ActiveBadge:     { marginTop: 14, backgroundColor: "rgba(127,119,221,0.12)", borderRadius: 10, padding: 10, alignItems: "center" },
  capa2ActiveText:      { fontSize: 13, color: "#7F77DD", fontWeight: "600" },
  profileLink:          { marginTop: 12, backgroundColor: "rgba(232,24,90,0.07)", borderWidth: 1, borderColor: "rgba(232,24,90,0.2)", borderRadius: 12, padding: 12 },
  profileLinkText:      { color: "#F06090", fontSize: 13 },
  profileLinkEmpty:     { marginTop: 12, borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 12, padding: 12, alignItems: "center" },
  profileLinkEmptyText: { color: "#555", fontSize: 13 },

  // Nav inferior
  bottomNav:   { flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingVertical: 10, paddingBottom: 16, borderTopWidth: 1, borderTopColor: "#2A2A2A", backgroundColor: "#0D0D0D" },
  navItem:     { alignItems: "center", paddingHorizontal: 10 },
  navIcon:     { fontSize: 22 },
  navLabel:    { fontSize: 10, color: "#888", marginTop: 2 },
  navActive:   { color: "#E8185A" },
  navPostBtn:  { width: 48, height: 48, borderRadius: 24, backgroundColor: "#E8185A", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  navPostText: { color: "white", fontSize: 26, fontWeight: "300", lineHeight: 30 },
});