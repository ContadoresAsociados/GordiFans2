import { useEffect, useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  SafeAreaView, StatusBar, TextInput, Alert, Image,
  Dimensions, FlatList, Keyboard, KeyboardAvoidingView,
  Platform, TouchableWithoutFeedback, Share, Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Video } from "expo-av";
import { initializeApp } from "firebase/app";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, sendPasswordResetEmail,
} from "firebase/auth";
import {
  getFirestore, doc, setDoc, getDoc, updateDoc,
  collection, addDoc, getDocs, orderBy, query, where, serverTimestamp,
  increment, arrayUnion, arrayRemove,
} from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import * as ImagePicker from "expo-image-picker";
import { splitCoins, buildSearchQuery, normalizeText } from "./utils/socialLogic";
import { onAuthStateChanged } from "firebase/auth";

const LOGO = require('./assets/logo.jpeg');

// ── FIREBASE ─────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyCok54hIXIdlEJgbOlzP3PWZ1RznGXS3e8",
  authDomain: "gordifans-63fe2.firebaseapp.com",
  projectId: "gordifans-63fe2",
  storageBucket: "gordifans-63fe2.firebasestorage.app",
  messagingSenderId: "930608412080",
  appId: "1:930608412078:web:06107eb0e67401d833443f",
};
const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);
const storage = getStorage(app);

const SCREEN_W = Dimensions.get("window").width;

const NOTIFICATIONS = [
  { id: "n1", title: "¡Bienvenida a GordiFans!", body: "Tu cuenta está lista para publicar contenido.", time: "Ahora", read: false },
  { id: "n2", title: "Nuevo regalo recibido", body: "Recibiste 100 coins por una publicación reciente.", time: "Hace 1 h", read: false },
  { id: "n3", title: "Tu post con marca fue aprobado", body: "El contenido patrocinado ya está visible en el feed.", time: "Ayer", read: false },
];

// ── REACCIONES ────────────────────────────────────────────
const REACTIONS = ["❤️", "🔥", "😍", "💪", "👏", "🪙", "✨", "😎"];

// ── CONSTANTES ────────────────────────────────────────────
const CATEGORIAS = [
  "Lifestyle", "Moda Curvy", "Moda Plus Size", "Fitness", "Baile",
  "Arte", "Belleza", "Cocina", "Viajes", "Motivación",
  "Humor", "Maternidad", "Emprendimiento", "Música", "Otro",
];

const SECTORES = [
  { id: "moda",       label: "Moda",        emoji: "👗" },
  { id: "belleza",    label: "Belleza",      emoji: "💄" },
  { id: "alimentos",  label: "Alimentos",    emoji: "🍽️" },
  { id: "hogar",      label: "Hogar",        emoji: "🏠" },
  { id: "salud",      label: "Salud",        emoji: "💪" },
  { id: "tecnologia", label: "Tecnología",   emoji: "📱" },
  { id: "otro",       label: "Otro",         emoji: "🏷️" },
];

const MARCAS_EJEMPLO = [
  { id: "electrolit", nombre: "Electrolit",     sector: "Salud",     emoji: "💧" },
  { id: "garnier",    nombre: "Garnier Fructis", sector: "Belleza",   emoji: "💚" },
  { id: "suavitel",   nombre: "Suavitel",        sector: "Hogar",     emoji: "🌸" },
  { id: "liverpool",  nombre: "Liverpool",       sector: "Moda",      emoji: "🛍️" },
  { id: "cyp",        nombre: "C&P Bodega",      sector: "Alimentos", emoji: "🏷️" },
];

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
//  PASSWORD INPUT — fuera de App para evitar re-mount en cada render
//  (Si está DENTRO de App, React lo trata como componente nuevo en
//   cada re-render y desmonta el TextInput, quitando el foco/teclado)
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
  if (pass.length < 8)             return "Debe tener al menos 8 caracteres";
  if (!/[A-Z]/.test(pass))         return "Debe incluir al menos una MAYÚSCULA";
  if (!/[a-z]/.test(pass))         return "Debe incluir al menos una minúscula";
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
  const [user,         setUser]         = useState(null);
  const [perfil,       setPerfil]       = useState(null);
  const [activeNav,    setActiveNav]    = useState("home");
  const [feedTab,      setFeedTab]      = useState("paraTi");
  const [feedHeight,   setFeedHeight]   = useState(0);
  const [posts,        setPosts]        = useState([]);
  const [userPosts,    setUserPosts]    = useState([]);
  const [marcasVerif,  setMarcasVerif]  = useState([]);
  const [followedIds,  setFollowedIds]  = useState([]);
  const [searchText,   setSearchText]   = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [commentsByPost, setCommentsByPost] = useState({});
  const [activeCommentPostId, setActiveCommentPostId] = useState(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [wallet, setWallet] = useState(0);
  const [profileTab, setProfileTab] = useState("posts");
  const [showExclusivePlans, setShowExclusivePlans] = useState(false);
  const [exclusivePlansCreator, setExclusivePlansCreator] = useState("");
  const [exclusivePlansCreatorId, setExclusivePlansCreatorId] = useState(null);
  const [subscribedCreators, setSubscribedCreators] = useState([]);
  const [publicProfile, setPublicProfile] = useState(null);
  const [publicProfilePosts, setPublicProfilePosts] = useState([]);
  const [publicProfileTab, setPublicProfileTab] = useState("posts");
  const [selectedPost, setSelectedPost] = useState(null);
  const [profileFollowers, setProfileFollowers] = useState([]);
  const [profileFollowing, setProfileFollowing] = useState([]);
  const [notifications, setNotifications] = useState(NOTIFICATIONS);

  const [nuevoPostMediaType, setNuevoPostMediaType] = useState("image");
  const [nuevoPostMediaUri, setNuevoPostMediaUri] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
      if (authUser) {
        setUser(authUser);
        try {
          await cargarPosts(authUser.uid);
          await cargarMarcas();
          setScreen("home");
        } catch (e) {
          console.log("Error cargando datos de sesión:", e);
        }
      } else {
        setUser(null);
        setPerfil(null);
        setPosts([]);
        setUserPosts([]);
        setMarcasVerif([]);
        setFollowedIds([]);
        setSearchResults([]);
        setActiveCommentPostId(null);
        setCommentDraft("");
        setWallet(0);
        setScreen("splash");
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (user?.uid) {
      cargarPerfilCompleto(user.uid);
    }
  }, [user?.uid]);

  useEffect(() => {
    if (activeCommentPostId) {
      cargarComentarios(activeCommentPostId);
    }
  }, [activeCommentPostId]);

  // ── Auth ──────────────────────────────────────────────
  const [userType,     setUserType]     = useState("");
  const [email,        setEmail]        = useState("");
  const [password,     setPassword]     = useState("");
  const [showPass,     setShowPass]     = useState(false);
  const [nombre,       setNombre]       = useState("");

  // ── Registro Marca ────────────────────────────────────
  const [marcaNombre,     setMarcaNombre]     = useState("");
  const [marcaContacto,   setMarcaContacto]   = useState("");
  const [marcaRFC,        setMarcaRFC]        = useState("");
  const [marcaSector,     setMarcaSector]     = useState("");
  const [marcaSectorOtro, setMarcaSectorOtro] = useState("");
  const [marcaWeb,        setMarcaWeb]        = useState("");

  // ── Edición perfil ────────────────────────────────────
  const [editando,      setEditando]      = useState(false);
  const [editNombre,    setEditNombre]    = useState("");
  const [editBio,       setEditBio]       = useState("");
  const [editLink,      setEditLink]      = useState("");
  const [editUbicacion, setEditUbicacion] = useState("");

  // ── Recuperar contraseña ──────────────────────────────
  const [showRecuperar,  setShowRecuperar]  = useState(false);
  const [emailRecuperar, setEmailRecuperar] = useState("");
  const [showPassRecup,  setShowPassRecup]  = useState(false);

  // ── Nuevo post ────────────────────────────────────────
  const [showNuevoPost,    setShowNuevoPost]    = useState(false);
  const [nuevoPostStep,    setNuevoPostStep]    = useState(1);
  const [nuevoPostCaption, setNuevoPostCaption] = useState("");
  const [nuevoPostTag,     setNuevoPostTag]     = useState("Lifestyle");
  const [nuevoPostTipo,    setNuevoPostTipo]    = useState("publico");
  const [nuevoPostMarca,   setNuevoPostMarca]   = useState("");
  const [nuevoPostTier,    setNuevoPostTier]    = useState("fan");

  // ── Reacciones ────────────────────────────────────────
  const [reactionPickerId, setReactionPickerId] = useState(null); // postId activo
  const [userReactions,    setUserReactions]    = useState({});   // { postId: emoji }

  // ── Cargar datos ──────────────────────────────────────
  const cargarPosts = async (uid = user?.uid) => {
    try {
      const q    = query(collection(db, "posts"), orderBy("creadoEn", "desc"));
      const snap = await getDocs(q);
      setPosts(snap.docs.map(d => {
        const data = d.data();
        const likedBy = Array.isArray(data.likedBy) ? data.likedBy : [];
        return { id: d.id, ...data, liked: !!uid && likedBy.includes(uid) };
      }));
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

  const cargarListasSeguimiento = async (uid = user?.uid) => {
    if (!uid) {
      setProfileFollowers([]);
      setProfileFollowing([]);
      return;
    }
    try {
      const snap = await getDoc(doc(db, "usuarios", String(uid)));
      const data = snap.data() || {};
      const followingIds = Array.isArray(data.siguiendoIds) ? data.siguiendoIds : [];
      const followersSnap = await getDocs(query(collection(db, "usuarios"), where("siguiendoIds", "array-contains", String(uid))));
      const followers = followersSnap.docs.map(d => ({ uid: d.id, ...d.data() }));
      const following = [];
      for (const id of followingIds.slice(0, 50)) {
        const userSnap = await getDoc(doc(db, "usuarios", String(id)));
        if (userSnap.exists()) following.push({ uid: userSnap.id, ...userSnap.data() });
      }
      setProfileFollowers(followers);
      setProfileFollowing(following);
    } catch (e) {
      console.log("Error listas seguimiento:", e);
      setProfileFollowers([]);
      setProfileFollowing([]);
    }
  };

  const cargarPerfilCompleto = async (uid = user?.uid) => {
    if (!uid) return;
    try {
      const snap = await getDoc(doc(db, "usuarios", uid));
      const data = snap.data();
      if (data) {
        setPerfil(data);
        setWallet(Number(data.coins || 0));
        setFollowedIds(Array.isArray(data.siguiendoIds) ? data.siguiendoIds : []);
        setSubscribedCreators(Array.isArray(data.suscritoIds) ? data.suscritoIds : []);
      }
    } catch (e) {
      console.log("Error perfil completo:", e);
    }
    try {
      // Sin orderBy aquí: evita depender de un índice compuesto de Firestore
      // (userId + creadoEn) que puede no existir y tumbaba posts/seguidores/seguidos a la vez.
      const postsSnap = await getDocs(query(collection(db, "posts"), where("userId", "==", uid)));
      const misPosts = postsSnap.docs.map(d => {
        const data = d.data();
        const likedBy = Array.isArray(data.likedBy) ? data.likedBy : [];
        return { id: d.id, ...data, liked: !!user?.uid && likedBy.includes(user.uid) };
      });
      misPosts.sort((a, b) => new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime());
      setUserPosts(misPosts);
    } catch (e) {
      console.log("Error posts de perfil:", e);
      setUserPosts([]);
    }
    await cargarListasSeguimiento(uid);
  };

  const cargarPerfilPublico = async (uid) => {
    if (!uid) {
      console.log("cargarPerfilPublico: uid inválido", uid);
      Alert.alert("Perfil no encontrado", "No se pudo identificar al usuario.");
      return;
    }
    try {
      console.log("cargarPerfilPublico uid", uid);
      const snap = await getDoc(doc(db, "usuarios", String(uid)));
      const data = snap.data();
      if (!data) {
        Alert.alert("Perfil no encontrado", "No fue posible cargar ese perfil.");
        return;
      }
      setPublicProfile({ uid: String(uid), ...data });
      setPublicProfileTab("posts");
      const postsSnap = await getDocs(query(collection(db, "posts"), where("userId", "==", String(uid))));
      const posts = postsSnap.docs.map(d => {
        const data = d.data();
        const likedBy = Array.isArray(data.likedBy) ? data.likedBy : [];
        return { id: d.id, ...data, liked: !!user?.uid && likedBy.includes(user.uid) };
      });
      posts.sort((a, b) => new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime());
      setPublicProfilePosts(posts);
      setActiveNav("publicProfile");
    } catch (e) {
      console.log("Error cargar perfil público:", e);
      Alert.alert("Error", "No se pudo cargar el perfil público.");
    }
  };

  const buscarCreadoras = async (value = "") => {
    setSearchText(value);
    const term = buildSearchQuery(value);
    if (!term) { setSearchResults([]); return; }
    try {
      const snap = await getDocs(collection(db, "usuarios"));
      const results = snap.docs
        .map(d => ({ uid: d.id, ...d.data() }))
        .filter(item => item.uid !== user?.uid && item.nombre)
        .filter(item => {
          const hayNombre = normalizeText(item.nombre).includes(term);
          const hayBio = normalizeText(item.bio || "").includes(term);
          return hayNombre || hayBio;
        })
        .map(item => ({ ...item, isFollowing: followedIds.includes(item.uid) }));
      setSearchResults(results);
    } catch (e) {
      console.log("Error búsqueda:", e);
    }
  };

  const cargarComentarios = async (postId) => {
    try {
      const q = query(collection(db, "posts", postId, "comments"), orderBy("creadoEn", "asc"));
      const snap = await getDocs(q);
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setCommentsByPost(prev => ({ ...prev, [postId]: data }));
    } catch (e) {
      console.log("Error comentarios:", e);
    }
  };

  const agregarComentario = async (postId) => {
    if (!commentDraft.trim() || !user?.uid) return;
    try {
      const newComment = {
        text: commentDraft.trim(),
        userId: user.uid,
        userName: perfil?.nombre || "Tú",
        userEmoji: perfil?.emoji || "👤",
        creadoEn: serverTimestamp(),
      };
      const refDoc = await addDoc(collection(db, "posts", postId, "comments"), newComment);
      await updateDoc(doc(db, "posts", postId), { comments: increment(1) });
      setCommentsByPost(prev => ({
        ...prev,
        [postId]: [...(prev[postId] || []), { id: refDoc.id, ...newComment, creadoEn: new Date().toISOString() }],
      }));
      setCommentDraft("");
      setPosts(prev => prev.map(post => post.id === postId ? { ...post, comments: (post.comments || 0) + 1 } : post));
    } catch (e) {
      console.log("Error al comentar:", e);
      Alert.alert("No se pudo guardar el comentario");
    }
  };

  const toggleFollow = async (targetUser) => {
    if (!user?.uid || !targetUser?.uid || targetUser.uid === user.uid) return;
    const alreadyFollowing = followedIds.includes(targetUser.uid);
    try {
      const currentUserRef = doc(db, "usuarios", user.uid);
      const targetRef = doc(db, "usuarios", targetUser.uid);
      if (alreadyFollowing) {
        await updateDoc(currentUserRef, { siguiendoIds: arrayRemove(targetUser.uid), siguiendo: increment(-1) });
        await updateDoc(targetRef, { seguidores: increment(-1) });
        setFollowedIds(prev => prev.filter(id => id !== targetUser.uid));
        setPerfil(prev => prev ? { ...prev, siguiendo: Math.max(0, (prev.siguiendo || 0) - 1) } : prev);
        setProfileFollowing(prev => prev.filter(u => u.uid !== targetUser.uid));
      } else {
        await updateDoc(currentUserRef, { siguiendoIds: arrayUnion(targetUser.uid), siguiendo: increment(1) });
        await updateDoc(targetRef, { seguidores: increment(1) });
        setFollowedIds(prev => prev.includes(targetUser.uid) ? prev : [...prev, targetUser.uid]);
        setPerfil(prev => prev ? { ...prev, siguiendo: (prev.siguiendo || 0) + 1 } : prev);
        setProfileFollowing(prev => prev.some(u => u.uid === targetUser.uid) ? prev : [...prev, targetUser]);
      }
      setSearchResults(prev => prev.map(item => item.uid === targetUser.uid ? { ...item, isFollowing: !alreadyFollowing } : item));
    } catch (e) {
      console.log("Error follow:", e);
      Alert.alert("No se pudo actualizar el seguimiento");
    }
  };

  const subirArchivo = async (uri, path) => {
    if (!uri) return "";
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const storageRef = ref(storage, `${path}/${fileName}`);
      await uploadBytes(storageRef, blob);
      return getDownloadURL(storageRef);
    } catch (e) {
      console.log("Error storage upload:", e);
      throw e;
    }
  };

  // ── Interacciones del feed ────────────────────────────
  const toggleLike = (id) => {
    const current =
      posts.find(p => p.id === id) ||
      userPosts.find(p => p.id === id) ||
      publicProfilePosts.find(p => p.id === id) ||
      (selectedPost && selectedPost.id === id ? selectedPost : null);
    const willLike = !current?.liked;
    const apply = (p) => p.id === id
      ? { ...p, liked: willLike, likes: Math.max(0, (p.likes || 0) + (willLike ? 1 : -1)) }
      : p;
    setPosts(ps => ps.map(apply));
    setUserPosts(ps => ps.map(apply));
    setPublicProfilePosts(ps => ps.map(apply));
    setSelectedPost(prev => prev && prev.id === id ? apply(prev) : prev);
    if (user?.uid) {
      updateDoc(doc(db, "posts", id), {
        likes: increment(willLike ? 1 : -1),
        likedBy: willLike ? arrayUnion(user.uid) : arrayRemove(user.uid),
      }).catch(e => console.log("Error al guardar like:", e));
    }
  };

  const sendReaction = (postId, emoji) => {
    const prev = userReactions[postId];
    const isSame = prev === emoji;
    setUserReactions(r => {
      const n = { ...r };
      if (isSame) delete n[postId];
      else n[postId] = emoji;
      return n;
    });
    const updateLikes = (p) => {
      if (p.id !== postId) return p;
      const currentLikes = p.likes || 0;
      if (isSame) {
        return { ...p, likes: Math.max(0, currentLikes - 1) };
      }
      if (!prev) {
        return { ...p, likes: currentLikes + 1 };
      }
      return p;
    };
    setPosts(ps => ps.map(updateLikes));
    setPublicProfilePosts(ps => ps.map(updateLikes));
    setSelectedPost(prev => {
      if (!prev || prev.id !== postId) return prev;
      const currentLikes = prev.likes || 0;
      if (isSame) return { ...prev, likes: Math.max(0, currentLikes - 1) };
      if (!prev) return prev;
      return { ...prev, likes: currentLikes + 1 };
    });
    setReactionPickerId(null);
  };

  const compartirPost = async (post) => {
    try {
      await Share.share({
        message: `Mira el contenido de ${post.userName} en GordiFans 🍑\nhttps://gordifans.com`,
        title: `GordiFans — ${post.userName}`,
      });
    } catch (e) { console.log("Share error:", e); }
  };

  const enviarRegalo = async (post) => {
    const opciones = [
      { label: "🌹 Rosa  ·  10 coins", amount: 10 },
      { label: "💋 Beso  ·  50 coins", amount: 50 },
      { label: "🔥 Fuego  ·  100 coins", amount: 100 },
      { label: "💎 Diamante  ·  500 coins", amount: 500 },
    ];
    const opcionesUI = opciones.map(item => ({ text: item.label, onPress: async () => {
      const saldo = wallet || Number(perfil?.coins || 0);
      if (saldo < item.amount) {
        Alert.alert("Sin suficientes coins", "Compra coins o vuelve a intentar más tarde.");
        return;
      }
      try {
        const split = splitCoins(item.amount);
        await updateDoc(doc(db, "usuarios", user.uid), { coins: increment(-item.amount) });
        await updateDoc(doc(db, "usuarios", post.userId), { coins: increment(split.creator), ganado: increment(split.creator) });
        await updateDoc(doc(db, "usuarios", user.uid), { walletTx: arrayUnion({ type: "gift", targetId: post.userId, amount: item.amount, createdAt: new Date().toISOString() }) });
        await addDoc(collection(db, "wallet_transactions"), {
          fromUid: user.uid,
          toUid: post.userId,
          amount: item.amount,
          creatorSplit: split.creator,
          platformSplit: split.platform,
          createdAt: serverTimestamp(),
        });
        setWallet(prev => prev - item.amount);
        setPerfil(prev => prev ? { ...prev, coins: (prev.coins || 0) - item.amount } : prev);
        Alert.alert("🎁 Enviado", `Le mandaste ${item.label} a ${post.userName}`);
      } catch (e) {
        console.log("Error regalo:", e);
        Alert.alert("No se pudo enviar el regalo");
      }
    }}));
    Alert.alert(`🪙 Regalo para ${post.userName}`, "Elige tu regalo:", [...opcionesUI, { text: "Cancelar", style: "cancel" }]);
  };

  const verPerfilCreador = (target) => {
    const uid = target.userId || target.uid;
    if (!uid) return;
    if (uid === user?.uid) {
      setActiveNav("profile");
      return;
    }
    if (uid === "sample") {
      Alert.alert("Contenido de ejemplo", "Este post es solo una muestra y todavía no tiene un perfil real.");
      return;
    }
    cargarPerfilPublico(uid);
  };

  const openPostDetail = (post) => {
    if (!post) return;
    setSelectedPost(post);
    cargarComentarios(post.id);
  };

  const closePostDetail = () => setSelectedPost(null);

  const verPlanesSubscripcion = (post) => {
    abrirPlanesExclusivos(post.userName);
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
        { Alert.alert("RFC inválido", "El RFC de empresa debe tener 12 caracteres:\n3 letras + 6 dígitos fecha + 3 homoclave\n\nEjemplo: EMX800101AB3\n\nConsúltalo en tu Constancia de Situación Fiscal del SAT."); return; }
      if (!marcaWeb || !validarURL(marcaWeb))
        { Alert.alert("Sitio web requerido", "El sitio web oficial es obligatorio para verificar tu empresa.\nEj: www.tumarca.com.mx"); return; }
    } else {
      if (!email || !password || !nombre || !userType)
        { Alert.alert("Campos incompletos", "Llena todos los campos"); return; }
    }
    const passError = validarPassword(password);
    if (passError) { Alert.alert("Contraseña insegura", passError); return; }

    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const sectorFinal = marcaSector === "Otro" ? marcaSectorOtro.trim() : marcaSector;
      let perfilData;
      if (userType === "Marca") {
        perfilData = {
          nombre: marcaContacto, nombreMarca: marcaNombre, email, userType,
          rfc: marcaRFC.toUpperCase().trim(), sector: sectorFinal, sitioWeb: marcaWeb,
          bio: "", link: "", ubicacion: "", fotoPerfil: "", emoji: "🏷️",
          seguidores: 0, siguiendo: 0, posts: 0, ganado: 0, coins: 100,
          capa1Active: false, capa2Active: false, marcaVerificada: false,
          creadoEn: new Date().toISOString(),
        };
        await setDoc(doc(db, "marcas", cred.user.uid), {
          uid: cred.user.uid, nombre: marcaNombre, contacto: marcaContacto,
          email, rfc: marcaRFC.toUpperCase().trim(), sector: sectorFinal, sitioWeb: marcaWeb,
          emoji: "🏷️", verified: false, status: "pendiente", creadoEn: serverTimestamp(),
        });
      } else {
        perfilData = {
          nombre, email, userType, bio: "", link: "", ubicacion: "", fotoPerfil: "",
          emoji: "👤", seguidores: 0, siguiendo: 0, posts: 0, ganado: 0, coins: 100,
          capa1Active: false, capa2Active: false,
          creadoEn: new Date().toISOString(),
        };
      }
      await setDoc(doc(db, "usuarios", cred.user.uid), perfilData);
      setUser(cred.user); setPerfil(perfilData); setWallet(100);
      await cargarPosts(cred.user.uid); await cargarMarcas(); await cargarPerfilCompleto(cred.user.uid);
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
      setUser(cred.user); setPerfil(snap.data()); setWallet(Number(snap.data()?.coins || 0));
      await cargarPosts(cred.user.uid); await cargarMarcas(); await cargarPerfilCompleto(cred.user.uid);
      setScreen("home");
    } catch { Alert.alert("Error", "Correo o contraseña incorrectos"); }
    setLoading(false);
  };

  // ── Logout ────────────────────────────────────────────
  const handleLogout = async () => {
    await signOut(auth);
    setUser(null); setPerfil(null); setPosts([]); setUserPosts([]); setMarcasVerif([]);
    setUserReactions({}); setReactionPickerId(null); setFollowedIds([]); setSearchResults([]);
    setActiveCommentPostId(null); setCommentDraft(""); setWallet(0);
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

  const elegirFotoPerfil = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) { Alert.alert("Permiso necesario", "Necesitamos acceso a tu galería"); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.9 });
    if (!result.canceled) {
      const asset = result.assets[0];
      try {
        const url = await subirArchivo(asset.uri, "profiles");
        await updateDoc(doc(db, "usuarios", user.uid), { fotoPerfil: url });
        setPerfil({ ...perfil, fotoPerfil: url });
      } catch (e) {
        console.log("Error storage profile:", e);
        Alert.alert("No se pudo subir la foto");
      }
    }
  };

  const abrirPlanesExclusivos = (creatorName = "esta creadora", creatorId = null) => {
    setExclusivePlansCreator(creatorName);
    setExclusivePlansCreatorId(creatorId);
    setShowExclusivePlans(true);
  };

  const abrirCheckoutExclusivo = async (planId = "monthly") => {
    const base = "https://gordifans.com/planes";
    const creatorParam = exclusivePlansCreatorId ? `&creator=${exclusivePlansCreatorId}` : "";
    const urls = {
      weekly: `${base}?plan=weekly${creatorParam}`,
      monthly: `${base}?plan=monthly${creatorParam}`,
      ppv: `${base}?plan=ppv${creatorParam}`,
    };
    try {
      await Linking.openURL(urls[planId] || urls.monthly);
    } catch {
      Alert.alert("No se pudo abrir el pago", "Intenta de nuevo más tarde");
    }
  };

  const confirmarSuscripcion = async () => {
    if (!user?.uid || !exclusivePlansCreatorId) return;
    try {
      await updateDoc(doc(db, "usuarios", user.uid), { suscritoIds: arrayUnion(exclusivePlansCreatorId) });
      setSubscribedCreators(prev => prev.includes(exclusivePlansCreatorId) ? prev : [...prev, exclusivePlansCreatorId]);
      setShowExclusivePlans(false);
      Alert.alert("✅ Suscripción activa", "Ahora tienes acceso al contenido exclusivo de esta creadora.");
    } catch (e) {
      console.log("Error suscripción:", e);
      Alert.alert("No se pudo activar", "Intenta de nuevo más tarde");
    }
  };

  const abrirCheckoutCoins = async () => {
    try {
      await Linking.openURL("https://gordifans.com/coins");
    } catch {
      Alert.alert("No se pudo abrir la compra", "Intenta de nuevo más tarde");
    }
  };

  const marcarNotificacionLeida = async (id) => {
    setNotifications(prev => prev.map(item => item.id === id ? { ...item, read: true } : item));
  };

  // ── Activar Capa 2 ────────────────────────────────────
  const activarCapa2 = () => {
    Alert.alert(
      "🔒 Página Exclusiva",
      "Aquí puedes habilitar acceso premium para contenido sugerente, artístico y más explícito dentro de los límites de la tienda.\n\n• Sin contenido pornográfico\n• Planes semanales y mensuales\n• El pago sale de nuestra web segura",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Ver planes", onPress: () => abrirPlanesExclusivos(perfil?.nombre || "esta creadora") },
        { text: "Activar", onPress: async () => {
          try {
            await updateDoc(doc(db, "usuarios", user.uid), { capa2Active: true });
            setPerfil({ ...perfil, capa2Active: true });
            abrirPlanesExclusivos(perfil?.nombre || "esta creadora");
            Alert.alert("🔒 ¡Listo!", "Tu página exclusiva quedó habilitada. Ahora puedes publicar contenido premium desde el botón +.");
          } catch { Alert.alert("Error", "No se pudo activar"); }
        }}
      ]
    );
  };

  // ── Nuevo post ────────────────────────────────────────
  const cancelarNuevoPost = () => {
    setNuevoPostMediaType("image"); setNuevoPostMediaUri(null); setNuevoPostCaption(""); setNuevoPostTag("Lifestyle");
    setNuevoPostTipo("publico"); setNuevoPostMarca(""); setNuevoPostTier("fan");
    setNuevoPostStep(1); setShowNuevoPost(false);
  };

  const elegirMediaPost = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) { Alert.alert("Permiso necesario", "Necesitamos acceso a tu galería"); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.All, allowsEditing: false });
    if (!result.canceled) {
      const asset = result.assets[0];
      const selectedType = asset.type === "video" ? "video" : "image";
      setNuevoPostMediaType(selectedType);
      if (selectedType === "image") {
        const sizeKB = asset.fileSize ? asset.fileSize / 1024 : 0;
        if (sizeKB > 2000) { Alert.alert("Imagen muy pesada", `~${Math.round(sizeKB)}KB. Recórtala o usa una versión más ligera.`); return; }
      }
      if (selectedType === "video" && !asset.uri) {
        Alert.alert("Selecciona un video", "Por favor elige un archivo de video.");
        return;
      }
      setNuevoPostMediaUri(asset.uri);
    }
  };

  const irAPaso2 = () => {
    if (!nuevoPostMediaUri) { Alert.alert("Sin contenido", "Selecciona una imagen o video primero"); return; }
    setNuevoPostStep(2);
  };

  const publicarPost = async () => {
    if (nuevoPostTipo === "marca" && !nuevoPostMarca) { Alert.alert("Selecciona una marca", "Elige la marca con la que colaboras"); return; }
    if (nuevoPostTipo === "pagina" && !perfil?.capa2Active) { Alert.alert("Capa 2 no activa", "Activa tu Página Exclusiva desde tu Perfil"); return; }
    setLoading(true);
    try {
      const uploadedMedia = await subirArchivo(nuevoPostMediaUri, "posts");
      if (!uploadedMedia) { Alert.alert("Sin contenido", "No se pudo preparar el archivo para subir."); return; }
      const estado = nuevoPostTipo === "marca" ? "pendiente_aprobacion" : "publicado";
      const postData = {
        userId:     user.uid,
        userName:   perfil.userType === "Marca" ? (perfil.nombreMarca || perfil.nombre) : perfil.nombre,
        userHandle: `@${perfil.nombre.toLowerCase().replace(/ /g, "")}`,
        userEmoji:  perfil.emoji,
        userFoto:   perfil.fotoPerfil || "",
        imagen:     uploadedMedia,
        mediaUrl:   uploadedMedia,
        mediaType:  nuevoPostMediaType,
        caption:    nuevoPostCaption,
        tag:        nuevoPostTag,
        tipo:       nuevoPostTipo,
        marca:      nuevoPostTipo === "marca"  ? nuevoPostMarca : "",
        tier:       nuevoPostTipo === "pagina" ? nuevoPostTier  : "",
        estado,
        likes: 0, comments: 0,
        isMarca: perfil.userType === "Marca",
        hasLink: !!perfil.link,
        link:    perfil.link || "",
        creadoEn: new Date().toISOString(),
      };
      await addDoc(collection(db, "posts"), postData);
      await updateDoc(doc(db, "usuarios", user.uid), { posts: (perfil.posts || 0) + 1 });
      setPerfil({ ...perfil, posts: (perfil.posts || 0) + 1 });
      cancelarNuevoPost(); await cargarPosts(); await cargarPerfilCompleto(user.uid); setActiveNav("home");
      if (nuevoPostTipo === "marca")
        Alert.alert("⏳ En revisión", `Tu post con ${nuevoPostMarca} será visible en el feed una vez que la marca lo apruebe (24-48 hrs).`);
      else
        Alert.alert("¡Listo!", nuevoPostTipo === "pagina" ? "🔒 Publicado en tu Página Exclusiva" : "🎉 ¡Post publicado!");
    } catch {
      Alert.alert("No se pudo publicar", "• El contenido puede ser muy pesado\n• Verifica tu conexión\n• Intenta con otro archivo");
    }
    setLoading(false);
  };

  // ── Render item feed TikTok ───────────────────────────
  const renderFeedItem = ({ item: post }) => {
    const mediaUrl   = post.mediaUrl || post.imagen;
    const isVideo    = post.mediaType === "video";
    const hasMedia   = mediaUrl && mediaUrl.length > 10;
    const esMarca    = post.tipo === "marca" && post.marca;
    const esPagina   = post.tipo === "pagina";
    const esMiPost   = post.userId === user?.uid;
    const estaPend   = post.estado === "pendiente_aprobacion" && !esMiPost;
    const estaSuscrito = esPagina && subscribedCreators.includes(post.userId);
    if (estaPend) return null;

    // ── Contenido de Capa 2 bloqueado para no suscriptores ──
    if (esPagina && !esMiPost && !estaSuscrito) {
      return (
        <View style={{ height: feedHeight, width: SCREEN_W, backgroundColor: "#0D0D0D", alignItems: "center", justifyContent: "center" }}>
          {isVideo ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center" }]}>
              <Text style={{ fontSize: 72, opacity: 0.1 }}>🎬</Text>
            </View>
          ) : hasMedia ? (
            <Image source={{ uri: mediaUrl }} style={[StyleSheet.absoluteFill, { opacity: 0.06 }]} resizeMode="cover" />
          ) : null}
          <LinearGradient colors={["#0D0D0D", "#1a0a2e", "#0D0D0D"]} style={StyleSheet.absoluteFill} />
          <View style={s.lockCard}>
            <Text style={s.lockIcon}>🔒</Text>
            <Text style={s.lockTitle}>Contenido exclusivo</Text>
            <Text style={s.lockCreator}>{post.userName}</Text>
            <Text style={s.lockDesc}>Suscríbete a la Página Exclusiva de {post.userName} para ver este contenido</Text>
            <TouchableOpacity style={s.lockBtn} onPress={() => abrirPlanesExclusivos(post.userName, post.userId)}>
              <Text style={s.lockBtnText}>Ver planes de suscripción</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={s.lockInfo} onPress={() => verPerfilCreador(post)} activeOpacity={0.85}>
            <View style={s.tikAvatar}>
              {post.userFoto && post.userFoto.length > 10
                ? <Image source={{ uri: post.userFoto }} style={s.tikAvatarImg} />
                : <Text style={{ fontSize: 14 }}>{post.userEmoji || "👤"}</Text>
              }
            </View>
            <Text style={[s.tikName, { marginLeft: 8 }]}>{post.userName}</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // ── Post normal ──────────────────────────────────────
    const userReaction = userReactions[post.id];
    const reactionEmoji = userReaction || (post.liked ? "❤️" : "🤍");
    const pickerOpen = reactionPickerId === post.id;

    return (
      <View style={{ height: feedHeight, width: SCREEN_W, backgroundColor: post.color || "#0D0D0D" }}>
        {isVideo ? (
          <Video
            source={{ uri: mediaUrl }}
            useNativeControls
            shouldPlay={false}
            isLooping
            resizeMode="cover"
            style={StyleSheet.absoluteFill}
          />
        ) : hasMedia ? (
          <Image source={{ uri: mediaUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <View style={[StyleSheet.absoluteFill, s.tikBgPlaceholder]}>
            <Text style={s.tikBgEmoji}>{post.fgEmoji || post.userEmoji || "🍑"}</Text>
          </View>
        )}
        <LinearGradient colors={["transparent", "rgba(0,0,0,0.85)"]} style={s.tikGrad} />

        {/* Badges */}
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
        {estaSuscrito && esPagina && !esMiPost && (
          <View style={[s.tikSponsorBadge, { backgroundColor: "rgba(62, 152, 255, 0.9)" }]}> 
            <Text style={s.tikSponsorText}>✅ Acceso exclusivo activo</Text>
          </View>
        )}
        <TouchableOpacity style={s.tikInfo} onPress={() => verPerfilCreador(post)} activeOpacity={0.85}>
          <View style={s.tikAvatar}>
            {post.userFoto && post.userFoto.length > 10
              ? <Image source={{ uri: post.userFoto }} style={s.tikAvatarImg} />
              : <Text style={{ fontSize: 16 }}>{post.userEmoji || "👤"}</Text>
            }
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={s.tikName}>{post.userName}</Text>
            <Text style={{ color: "#E8185A", fontSize: 14 }}> ✓</Text>
            {post.hasLink && (
              <TouchableOpacity style={s.tikExclBtn} onPress={() => abrirPlanesExclusivos(post.userName, post.userId)}>
                <Text style={s.tikExclText}>Ver exclusivo</Text>
              </TouchableOpacity>
            )}
          </View>
        </TouchableOpacity>
        {post.tag ? <Text style={s.tikTags}>#{post.tag.toLowerCase().replace(/\s/g, "")}</Text> : null}
        {post.caption ? <Text style={s.tikCaption} numberOfLines={2}>{post.caption}</Text> : null}
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={{ color: "#fff", fontSize: 13, marginRight: 4 }}>♪</Text>
          <Text style={s.tikAudioText}>{post.userName} · GordiFans</Text>
        </View>

        {/* Acciones derechas */}
        <View style={s.tikActions}>
          {/* ❤️ Like / reacción (long press para picker) */}
          <TouchableOpacity
            style={s.tikAction}
            onPress={() => {
              if (pickerOpen) { setReactionPickerId(null); return; }
              if (userReaction) sendReaction(post.id, userReaction); // quitar reacción
              else toggleLike(post.id);
            }}
            onLongPress={() => setReactionPickerId(pickerOpen ? null : post.id)}
            delayLongPress={400}
          >
            <Text style={s.tikActionIcon}>{reactionEmoji}</Text>
            <Text style={s.tikActionCount}>{fmtN(post.likes || 0)}</Text>
          </TouchableOpacity>

          {/* 💬 Comentarios */}
          <TouchableOpacity style={s.tikAction}
            onPress={() => {
              setActiveCommentPostId(post.id);
              cargarComentarios(post.id);
            }}>
            <Text style={s.tikActionIcon}>💬</Text>
            <Text style={s.tikActionCount}>{post.comments || 0}</Text>
          </TouchableOpacity>

          {/* 🪙 Regalo */}
          <TouchableOpacity style={s.tikAction} onPress={() => enviarRegalo(post)}>
            <Text style={s.tikActionIcon}>🪙</Text>
            <Text style={s.tikActionCount}>Regalo</Text>
          </TouchableOpacity>

          {/* ↗️ Compartir */}
          <TouchableOpacity style={s.tikAction} onPress={() => compartirPost(post)}>
            <Text style={s.tikActionIcon}>↗️</Text>
            <Text style={s.tikActionCount}>Compartir</Text>
          </TouchableOpacity>

          {/* Avatar creador → perfil */}
          <TouchableOpacity style={s.tikCreatorPfp} onPress={() => verPerfilCreador(post)}>
            {post.userFoto && post.userFoto.length > 10
              ? <Image source={{ uri: post.userFoto }} style={s.tikCreatorPfpImg} />
              : <Text style={{ fontSize: 16 }}>{post.userEmoji || "👤"}</Text>
            }
          </TouchableOpacity>
        </View>

        {/* Reaction picker — aparece con long press */}
        {pickerOpen && (
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            onPress={() => setReactionPickerId(null)}
            activeOpacity={1}
          >
            <View style={s.reactionBar}>
              {REACTIONS.map(emoji => (
                <TouchableOpacity
                  key={emoji}
                  style={[s.reactionBubble, userReaction === emoji && s.reactionBubbleActive]}
                  onPress={() => sendReaction(post.id, emoji)}
                >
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
          <Text style={s.splashLogo}><Text style={s.splashLogoG}>Gordi</Text><Text style={s.splashLogoF}>Fans</Text></Text>
          <Text style={s.splashTagline}>Tu cuerpo es arte. Compártelo.</Text>
          <Text style={s.splashArc}>Tu comunidad curvy mexicana</Text>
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
            <Image   source={LOGO}  style={s.authLogoImg}  resizeMode="contain"/>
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
                        <Text style={s.marcaInfoText}>🏷️ Las cuentas de Marca son revisadas manualmente. Te notificaremos en 24-48 horas hábiles tras verificar RFC, sitio web y datos.</Text>
                      </View>
                      <Text style={s.label}>Nombre de la empresa / marca *</Text>
                      <TextInput style={s.input} placeholder="Ej. Electrolit México S.A. de C.V." placeholderTextColor="#666" value={marcaNombre} onChangeText={setMarcaNombre} />
                      <Text style={s.label}>Nombre del contacto *</Text>
                      <TextInput style={s.input} placeholder="Nombre del responsable de la cuenta" placeholderTextColor="#666" value={marcaContacto} onChangeText={setMarcaContacto} />
                      <Text style={s.label}>RFC de la empresa * (12 caracteres — persona moral)</Text>
                      <TextInput style={s.input} placeholder="Ej: EMX800101AB3" placeholderTextColor="#666"
                        value={marcaRFC}
                        onChangeText={t => setMarcaRFC(t.toUpperCase().replace(/[^A-ZÑ&0-9]/g, "").slice(0, 12))}
                        autoCapitalize="characters" maxLength={12} />
                      <Text style={s.labelNote}>3 letras + 6 dígitos fecha constitución + 3 homoclave. Sin espacios. Lo encuentras en tu Constancia de Situación Fiscal del SAT.</Text>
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
                          <TextInput style={s.input} placeholder="Ej. Telecomunicaciones, Educación, Deporte..." placeholderTextColor="#666" value={marcaSectorOtro} onChangeText={setMarcaSectorOtro} />
                        </>
                      )}
                      <Text style={[s.label, { marginTop: 8 }]}>Sitio web oficial * (requerido para verificación)</Text>
                      <TextInput style={s.input} placeholder="www.tumarca.com.mx" placeholderTextColor="#666" value={marcaWeb} onChangeText={setMarcaWeb} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
                      <Text style={s.labelNote}>Lo usamos para confirmar que la empresa es real y legítima.</Text>
                    </>
                  )}
                </>
              )}

              <Text style={[s.label, { marginTop: 12 }]}>Correo electrónico *</Text>
              <TextInput style={s.input} placeholder="correo@ejemplo.com" placeholderTextColor="#666" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />

              <Text style={s.label}>Contraseña *</Text>
              <PasswordInput
                value={password}
                onChange={setPassword}
                show={showPass}
                onToggle={() => setShowPass(v => !v)}
                placeholder={authMode === "register" ? "Mínimo 8 caracteres" : "Tu contraseña"}
              />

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
              <View style={s.mediaTypeRow}>
                <TouchableOpacity style={[s.mediaTypeBtn, nuevoPostMediaType === "image" && s.mediaTypeBtnActive]} onPress={() => setNuevoPostMediaType("image")}>
                  <Text style={[s.mediaTypeText, nuevoPostMediaType === "image" && s.mediaTypeTextActive]}>Imagen</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.mediaTypeBtn, nuevoPostMediaType === "video" && s.mediaTypeBtnActive]} onPress={() => setNuevoPostMediaType("video")}>
                  <Text style={[s.mediaTypeText, nuevoPostMediaType === "video" && s.mediaTypeTextActive]}>Video</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={s.imagenPickerBtn} onPress={elegirMediaPost}>
                {nuevoPostMediaUri
                  ? <View style={s.imagenPreview}>
                      <Image source={{ uri: nuevoPostMediaUri }} style={s.imagenPreview} />
                      {nuevoPostMediaType === "video" && <View style={s.mediaLabel}><Text style={s.mediaLabelText}>🎬 Video seleccionado</Text></View>}
                    </View>
                  : <View style={s.imagenPickerPlaceholder}>
                      <Text style={{ fontSize: 48 }}>{nuevoPostMediaType === "image" ? "📸" : "🎥"}</Text>
                      <Text style={s.imagenPickerText}>Toca para elegir {nuevoPostMediaType === "image" ? "una foto" : "un video"}</Text>
                      <Text style={s.imagenPickerSub}>{nuevoPostMediaType === "image" ? "JPG · PNG" : "MP4 · MOV"}</Text>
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
          <TouchableOpacity onPress={publicarPost}><Text style={[s.editSave, { color: loading ? "#555" : "#E8185A" }]}>{loading ? "..." : "Publicar"}</Text></TouchableOpacity>
        </View>
        <ScrollView style={s.scroll} contentContainerStyle={{ padding: 16 }}>
          <View style={s.postPreview}>
            {nuevoPostMediaType === "image" && nuevoPostMediaUri ? (
              <Image source={{ uri: nuevoPostMediaUri }} style={s.postPreviewImg} resizeMode="cover" />
            ) : nuevoPostMediaType === "video" && nuevoPostMediaUri ? (
              <View style={[s.postPreviewImg, { backgroundColor: "#111", alignItems: "center", justifyContent: "center" }]}>
                <Text style={{ fontSize: 36 }}>🎬</Text>
                <Text style={{ color: "#fff", marginTop: 8, textAlign: "center" }}>Video listo para publicar</Text>
              </View>
            ) : (
              <View style={[s.postPreviewImg, { backgroundColor: "#2a1a2e", alignItems: "center", justifyContent: "center" }]}><Text style={{ fontSize: 28 }}>📸</Text></View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={s.postPreviewTag}>{nuevoPostTag}</Text>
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
              if (!perfil?.capa2Active) { Alert.alert("Capa 2 no activa", "Ve a tu Perfil y activa tu Página Exclusiva primero.", [{ text: "Entendido" }]); return; }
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
                  <Text style={s.capa2ContentNoteText}>⚠️ Solo contenido sugerente/sexy. El contenido explícito viola las políticas de App Store y Play Store y está prohibido.</Text>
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
                {perfil?.fotoPerfil ? <Image source={{ uri: perfil.fotoPerfil }} style={s.editAvatarImg} /> : <Text style={s.editAvatarEmoji}>{perfil?.emoji || "👤"}</Text>}
                <View style={s.editAvatarOverlay}><Text style={{ color: "white", fontSize: 11, fontWeight: "700" }}>Cambiar foto</Text></View>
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

  const profilePosts = userPosts.filter(post => post.tipo !== "pagina");
  const profileExclusives = userPosts.filter(post => post.tipo === "pagina");
  const visiblePosts = feedTab === "siguiendo"
    ? posts.filter(post => followedIds.includes(post.userId) || post.userId === user?.uid || post.tipo !== "pagina")
    : posts;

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
              data={visiblePosts.length > 0 ? visiblePosts : (feedTab === "siguiendo" ? [] : SAMPLE_FEED)}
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
          <View style={{ padding: 14 }}>
            <TextInput
              style={s.searchInput}
              placeholder="🔍 Buscar perfiles..."
              placeholderTextColor="#777"
              value={searchText}
              onChangeText={buscarCreadoras}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <Text style={s.sectionTitle}>{searchResults.length > 0 ? "Resultados" : "🔥 Tendencias"}</Text>
          {searchResults.length > 0 ? (
            <View style={s.exploreGrid}>
              {searchResults.map((c) => (
                <TouchableOpacity key={c.uid} style={s.exploreCard} onPress={() => verPerfilCreador(c)}>
                  <View style={s.exploreImg}><Text style={{ fontSize: 48 }}>{c.emoji || "✨"}</Text></View>
                  <View style={{ padding: 10, flex: 1 }}><Text style={s.exploreName}>{c.nombre}</Text><Text style={s.exploreSubs}>{c.seguidores || 0} seguidores · {c.sector || c.userType || "Usuario"}</Text></View>
                  <TouchableOpacity style={[s.followBtn, c.isFollowing && s.followBtnActive]} onPress={() => toggleFollow(c)}>
                    <Text style={[s.followBtnText, c.isFollowing && s.followBtnTextActive]}>{c.isFollowing ? "Siguiendo" : "Seguir"}</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={s.exploreGrid}>
              {EXPLORE.map((c, i) => (
                <View key={i} style={s.exploreCard}>
                  <View style={s.exploreImg}><Text style={{ fontSize: 48 }}>{c.emoji}</Text></View>
                  <View style={{ padding: 10 }}><Text style={s.exploreName}>{c.name}</Text><Text style={s.exploreSubs}>{c.subs} seguidores · {c.tag}</Text></View>
                  <TouchableOpacity style={s.followBtn}><Text style={s.followBtnText}>Seguir</Text></TouchableOpacity>
                </View>
              ))}
            </View>
          )}
          <View style={{ height: 90 }} />
        </ScrollView>
      )}

      {activeNav === "alerts" && (
        <ScrollView style={s.scroll} contentContainerStyle={{ padding: 16 }}>
          <Text style={s.sectionTitle}>Alertas</Text>
          {notifications.length > 0 ? (
            notifications.map(item => (
              <TouchableOpacity key={item.id} style={[s.notificationCard, item.read && s.notificationCardRead]} onPress={() => marcarNotificacionLeida(item.id)}>
                <View style={s.notificationHead}>
                  <Text style={s.notificationTitle}>{item.title}</Text>
                  <Text style={s.notificationTime}>{item.time}</Text>
                </View>
                <Text style={s.notificationBody}>{item.body}</Text>
              </TouchableOpacity>
            ))
          ) : (
            <Text style={s.profileEmpty}>No tienes alertas nuevas.</Text>
          )}
          <View style={{ height: 90 }} />
        </ScrollView>
      )}

      {activeNav === "profile" && (
        <ScrollView style={s.scroll}>
          <View style={s.profileHero} />
          <TouchableOpacity style={s.profileAvatarWrap} onPress={elegirFotoPerfil}>
            {perfil?.fotoPerfil ? <Image source={{ uri: perfil.fotoPerfil }} style={s.profileAvatarImg} /> : <Text style={s.profileAvatarEmoji}>{perfil?.emoji || "👤"}</Text>}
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
            <View style={s.walletCard}>
              <Text style={s.walletLabel}>Saldo actual</Text>
              <Text style={s.walletValue}>{wallet || perfil?.coins || 0} coins</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
              <TouchableOpacity style={[s.btnPrimary, { flex: 1 }]} onPress={abrirEdicion}>
                <Text style={s.btnPrimaryText}>✏️ Editar perfil</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.btnOutline, { flex: 1, borderColor: "#E8185A" }]} onPress={abrirCheckoutCoins}>
                <Text style={[s.btnOutlineText, { color: "#E8185A" }]}>Recargar coins</Text>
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
              : <TouchableOpacity style={s.profileLinkEmpty} onPress={abrirEdicion}><Text style={s.profileLinkEmptyText}>+ Agrega tu link de contenido exclusivo</Text></TouchableOpacity>
            }
            <View style={[s.profileTabs, { flexWrap: "wrap" }]}> 
              <TouchableOpacity style={[s.profileTab, profileTab === "posts" && s.profileTabActive]} onPress={() => setProfileTab("posts")}> 
                <Text style={[s.profileTabText, profileTab === "posts" && s.profileTabTextActive]}>Posts</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.profileTab, profileTab === "exclusivos" && s.profileTabActive]} onPress={() => setProfileTab("exclusivos")}> 
                <Text style={[s.profileTabText, profileTab === "exclusivos" && s.profileTabTextActive]}>Exclusivos</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.profileTab, profileTab === "seguidores" && s.profileTabActive]} onPress={() => setProfileTab("seguidores")}> 
                <Text style={[s.profileTabText, profileTab === "seguidores" && s.profileTabTextActive]}>Seguidores</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.profileTab, profileTab === "siguiendo" && s.profileTabActive]} onPress={() => setProfileTab("siguiendo")}> 
                <Text style={[s.profileTabText, profileTab === "siguiendo" && s.profileTabTextActive]}>Siguiendo</Text>
              </TouchableOpacity>
            </View>
            <View style={{ marginTop: 18 }}>
              <Text style={s.sectionTitle}>{profileTab === "posts" ? "Tus posts" : profileTab === "exclusivos" ? "Exclusivos" : profileTab === "seguidores" ? "Quién te sigue" : "A quién sigues"}</Text>
              {profileTab === "posts" ? (
                profilePosts.length > 0 ? (
                  <View style={s.profileGrid}>
                    {profilePosts.slice(0, 6).map(post => (
                      <TouchableOpacity key={post.id} style={s.profileGridItem} onPress={() => openPostDetail(post)} activeOpacity={0.85}>
                        {post.mediaType === "video" ? (
                          <View style={[s.profileGridImage, { backgroundColor: "#111", alignItems: "center", justifyContent: "center" }]}>
                            <Text style={{ fontSize: 24 }}>🎬</Text>
                          </View>
                        ) : post.imagen ? (
                          <Image source={{ uri: post.imagen }} style={s.profileGridImage} resizeMode="cover" />
                        ) : (
                          <View style={s.profileGridPlaceholder}><Text style={{ fontSize: 24 }}>{post.userEmoji || "🖼️"}</Text></View>
                        )}
                        <Text style={s.profileGridCaption} numberOfLines={2}>{post.caption || "Sin descripción"}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : (
                  <Text style={s.profileEmpty}>Aún no tienes posts públicos.</Text>
                )
              ) : profileTab === "exclusivos" ? (
                perfil?.capa2Active ? (
                  profileExclusives.length > 0 ? (
                    <View style={s.profileGrid}>
                      {profileExclusives.slice(0, 6).map(post => (
                        <TouchableOpacity key={post.id} style={s.profileGridItem} onPress={() => openPostDetail(post)} activeOpacity={0.85}>
                          {post.mediaType === "video" ? (
                            <View style={[s.profileGridImage, { backgroundColor: "#111", alignItems: "center", justifyContent: "center" }]}>
                              <Text style={{ fontSize: 24 }}>🎬</Text>
                            </View>
                          ) : post.imagen ? (
                            <Image source={{ uri: post.imagen }} style={s.profileGridImage} resizeMode="cover" />
                          ) : (
                            <View style={s.profileGridPlaceholder}><Text style={{ fontSize: 24 }}>{post.userEmoji || "🖼️"}</Text></View>
                          )}
                          <Text style={s.profileGridCaption} numberOfLines={2}>{post.caption || "Sin descripción"}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : (
                    <Text style={s.profileEmpty}>Aún no tienes exclusivas publicadas.</Text>
                  )
                ) : (
                  <Text style={s.profileEmpty}>Activa tu Página Exclusiva para publicar contenido privado.</Text>
                )
              ) : profileTab === "seguidores" ? (
                profileFollowers.length > 0 ? (
                  <View>
                    {profileFollowers.map(person => (
                      <View key={person.uid} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#1f1f1f" }}>
                        <Text style={{ color: "#F5F0EB", fontWeight: "700" }}>{person.nombre || person.email || "Usuario"}</Text>
                        <Text style={{ color: "#888", fontSize: 12, marginTop: 2 }}>{person.userType || "Usuario"}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={s.profileEmpty}>Nadie te sigue todavía.</Text>
                )
              ) : (
                profileFollowing.length > 0 ? (
                  <View>
                    {profileFollowing.map(person => (
                      <View key={person.uid} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#1f1f1f" }}>
                        <Text style={{ color: "#F5F0EB", fontWeight: "700" }}>{person.nombre || person.email || "Usuario"}</Text>
                        <Text style={{ color: "#888", fontSize: 12, marginTop: 2 }}>{person.userType || "Usuario"}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={s.profileEmpty}>Aún no sigues a nadie.</Text>
                )
              )}
            </View>
          </View>
          <View style={{ height: 90 }} />
        </ScrollView>
      )}

      {activeNav === "publicProfile" && publicProfile && (
        <ScrollView style={s.scroll}>
          <TouchableOpacity style={{ padding: 14 }} onPress={() => setActiveNav("explore")}>
            <Text style={{ color: "#E8185A", fontWeight: "700" }}>← Volver</Text>
          </TouchableOpacity>
          <View style={s.profileHero} />
          <View style={s.profileBody}>
            <View style={[s.profileAvatarWrap, { alignSelf: "center" }]}> 
              {publicProfile.fotoPerfil ? <Image source={{ uri: publicProfile.fotoPerfil }} style={s.profileAvatarImg} /> : <Text style={s.profileAvatarEmoji}>{publicProfile.emoji || "👤"}</Text>}
            </View>
            <Text style={s.profileName}>
              {publicProfile.userType === "Marca" ? (publicProfile.nombreMarca || publicProfile.nombre) : (publicProfile.nombre || "Perfil")}{" "}
              <Text style={s.verified}>{publicProfile.userType === "Marca" ? "🏷️" : "✦"}</Text>
            </Text>
            <Text style={s.profileHandle}>@{publicProfile.nombre?.toLowerCase().replace(/ /g, "") || "usuario"} · {publicProfile.userType || "Usuario"}</Text>
            {publicProfile.userType === "Marca" && publicProfile.sector && <Text style={s.profileSector}>Sector: {publicProfile.sector}</Text>}
            {publicProfile.bio ? <Text style={s.profileBio}>{publicProfile.bio}</Text> : <Text style={s.profileBioEmpty}>Sin biografía pública.</Text>}
            <View style={s.profileStats}>
              <View style={s.stat}><Text style={s.statNum}>{publicProfile.seguidores || 0}</Text><Text style={s.statLabel}>Seguidores</Text></View>
              <View style={s.stat}><Text style={s.statNum}>{publicProfile.siguiendo  || 0}</Text><Text style={s.statLabel}>Siguiendo</Text></View>
              <View style={s.stat}><Text style={s.statNum}>{publicProfile.posts     || 0}</Text><Text style={s.statLabel}>Posts</Text></View>
              <View style={s.stat}><Text style={s.statNum}>${publicProfile.ganado   || 0}</Text><Text style={s.statLabel}>Ganado</Text></View>
            </View>
            <TouchableOpacity style={[s.btnPrimary, { marginTop: 14 }]} onPress={() => toggleFollow({ uid: publicProfile.uid })}>
              <Text style={s.btnPrimaryText}>{followedIds.includes(publicProfile.uid) ? "Siguiendo" : "Seguir"}</Text>
            </TouchableOpacity>
            <View style={s.profileTabs}>
              <TouchableOpacity style={[s.profileTab, publicProfileTab === "posts" && s.profileTabActive]} onPress={() => setPublicProfileTab("posts")}> 
                <Text style={[s.profileTabText, publicProfileTab === "posts" && s.profileTabTextActive]}>Posts</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.profileTab, publicProfileTab === "exclusivos" && s.profileTabActive]} onPress={() => setPublicProfileTab("exclusivos")}> 
                <Text style={[s.profileTabText, publicProfileTab === "exclusivos" && s.profileTabTextActive]}>Exclusivos</Text>
              </TouchableOpacity>
            </View>
            <View style={{ marginTop: 18 }}>
              <Text style={s.sectionTitle}>{publicProfileTab === "posts" ? "Publicaciones" : "Exclusivos"}</Text>
              {(publicProfileTab === "posts" ? publicProfilePosts.filter(p => p.tipo !== "pagina") : publicProfilePosts.filter(p => p.tipo === "pagina" && (subscribedCreators.includes(publicProfile.uid) || p.userId === user?.uid))).length > 0 ? (
                <View style={s.profileGrid}>
                  {(publicProfileTab === "posts" ? publicProfilePosts.filter(p => p.tipo !== "pagina") : publicProfilePosts.filter(p => p.tipo === "pagina" && (subscribedCreators.includes(publicProfile.uid) || p.userId === user?.uid))).map(post => (
                    <TouchableOpacity key={post.id} style={s.profileGridItem} onPress={() => openPostDetail(post)} activeOpacity={0.8}>
                      {post.mediaType === "video" ? (
                        <View style={[s.profileGridImage, { backgroundColor: "#111", alignItems: "center", justifyContent: "center" }]}> 
                          <Text style={{ fontSize: 24 }}>🎬</Text>
                        </View>
                      ) : post.imagen ? (
                        <Image source={{ uri: post.imagen }} style={s.profileGridImage} resizeMode="cover" />
                      ) : (
                        <View style={s.profileGridPlaceholder}><Text style={{ fontSize: 24 }}>{publicProfile.emoji || "🖼️"}</Text></View>
                      )}
                      <Text style={s.profileGridCaption} numberOfLines={2}>{post.caption || "Sin descripción"}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <Text style={s.profileEmpty}>{publicProfileTab === "posts" ? "No hay publicaciones públicas." : "Contenido exclusivo cerrado."}</Text>
              )}
            </View>
          </View>
          <View style={{ height: 90 }} />
        </ScrollView>
      )}

      {selectedPost && (
        <View style={s.postDetailOverlay}>
          <View style={s.postDetailCard}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.postDetailScroll}>
              <View style={s.postDetailHeader}>
                <Text style={s.postDetailTitle}>{selectedPost.userName}</Text>
                <TouchableOpacity onPress={closePostDetail}>
                  <Text style={s.postDetailCloseText}>Cerrar</Text>
                </TouchableOpacity>
              </View>
              {selectedPost.mediaType === "video" ? (
                <Video
                  source={{ uri: selectedPost.mediaUrl || selectedPost.imagen }}
                  useNativeControls
                  shouldPlay={false}
                  isLooping
                  resizeMode="contain"
                  style={s.postDetailMedia}
                />
              ) : selectedPost.imagen ? (
                <Image source={{ uri: selectedPost.imagen }} style={s.postDetailMedia} resizeMode="cover" />
              ) : (
                <View style={s.postDetailMediaPlaceholder}><Text style={s.postDetailMediaEmoji}>{selectedPost.userEmoji || "🖼️"}</Text></View>
              )}
              <Text style={s.postDetailCaption}>{selectedPost.caption || "Sin descripción"}</Text>
              <View style={s.postDetailMeta}>
                {selectedPost.tag ? <Text style={s.postDetailMetaText}>#{selectedPost.tag.toLowerCase().replace(/\s/g, "")}</Text> : null}
                <Text style={s.postDetailMetaText}>{fmtN(selectedPost.likes || 0)} likes · {selectedPost.comments || 0} comentarios</Text>
              </View>
              <View style={s.postDetailActions}>
                <TouchableOpacity style={s.postDetailActionBtn} onPress={() => toggleLike(selectedPost.id)}>
                  <Text style={s.postDetailActionText}>{selectedPost.liked ? "💔" : "❤️"} Me gusta</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.postDetailActionBtn} onPress={() => { setActiveCommentPostId(selectedPost.id); cargarComentarios(selectedPost.id); }}>
                  <Text style={s.postDetailActionText}>💬 Comentarios</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.postDetailActionBtn} onPress={() => enviarRegalo(selectedPost)}>
                  <Text style={s.postDetailActionText}>🪙 Regalar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.postDetailActionBtn} onPress={() => compartirPost(selectedPost)}>
                  <Text style={s.postDetailActionText}>↗️ Compartir</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      )}

      {activeCommentPostId && (
        <View style={s.commentSheet}>
          <View style={s.commentSheetHeader}>
            <Text style={s.commentSheetTitle}>💬 Comentarios</Text>
            <TouchableOpacity onPress={() => setActiveCommentPostId(null)}>
              <Text style={s.commentSheetClose}>Cerrar</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={commentsByPost[activeCommentPostId] || []}
            keyExtractor={(item) => item.id}
            style={{ maxHeight: 220 }}
            renderItem={({ item }) => (
              <View style={s.commentItem}>
                <Text style={s.commentAuthor}>{item.userName}</Text>
                <Text style={s.commentText}>{item.text}</Text>
              </View>
            )}
            ListEmptyComponent={<Text style={s.commentEmpty}>Sé el primero en comentar.</Text>}
          />
          <View style={s.commentInputRow}>
            <TextInput
              style={s.commentInput}
              placeholder="Escribe un comentario..."
              placeholderTextColor="#777"
              value={commentDraft}
              onChangeText={setCommentDraft}
            />
            <TouchableOpacity style={s.commentSendBtn} onPress={() => agregarComentario(activeCommentPostId)}>
              <Text style={s.commentSendText}>Enviar</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {showExclusivePlans && (
        <View style={s.premiumOverlay}>
          <View style={s.premiumCard}>
            <Text style={s.premiumTitle}>🔒 Acceso premium</Text>
            <Text style={s.premiumSubtitle}>{exclusivePlansCreator || "Esta creadora"}</Text>
            <Text style={s.premiumText}>Contenido exclusivo, más sugerente y artístico, sin pornografía explícita. Los planes se gestionan en una web segura de nuestro dominio.</Text>
            <View style={s.planList}>
              <TouchableOpacity style={s.planOption} onPress={() => abrirCheckoutExclusivo("weekly")}>
                <Text style={s.planLabel}>📅 Semanal · $99 MXN</Text>
                <Text style={s.planDesc}>Acceso por 7 días</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.planOption} onPress={() => abrirCheckoutExclusivo("monthly")}>
                <Text style={s.planLabel}>💎 Mensual · $249 MXN</Text>
                <Text style={s.planDesc}>Acceso completo por 30 días</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.planOption} onPress={() => abrirCheckoutExclusivo("ppv")}>
                <Text style={s.planLabel}>🎟️ PPV · Precio libre</Text>
                <Text style={s.planDesc}>Compra de contenido individual</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={s.premiumPrimaryBtn} onPress={() => abrirCheckoutExclusivo("monthly")}>
              <Text style={s.premiumPrimaryText}>Continuar al pago</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.premiumSecondaryBtn} onPress={() => setShowExclusivePlans(false)}>
              <Text style={s.premiumSecondaryText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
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
        <TouchableOpacity style={s.navItem} onPress={() => setActiveNav("alerts")}> 
          <Text style={s.navIcon}>🔔</Text><Text style={[s.navLabel, activeNav === "alerts" && s.navActive]}>Alertas</Text>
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
  splashLogo:    { fontSize: 44, fontWeight: "900", letterSpacing: -1.5, marginTop: 12 },
  splashLogoG:   { color: "#E8185A" },
  splashLogoF:   { color: "#F5A623", fontStyle: "italic" },
  splashTagline: { fontSize: 15, color: "#888", fontStyle: "italic", marginTop: 6, marginBottom: 4, textAlign: "center" },
  splashArc:     { fontSize: 12, color: "#555", letterSpacing: 0.5, marginBottom: 36, textAlign: "center" },
  splashFeats:   { width: "100%", marginBottom: 32 },
  feat:          { flexDirection: "row", alignItems: "flex-start", gap: 14, marginBottom: 18 },
  featIcon:      { width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(232,24,90,0.12)", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  featIconText:  { fontSize: 20 },
  featBody:      { flex: 1 },
  featTitle:     { fontSize: 15, fontWeight: "600", color: "#F5F0EB", marginBottom: 2 },
  featSub:       { fontSize: 13, color: "#666" },
  splashTerms:   { fontSize: 11, color: "#444", textAlign: "center", marginTop: 16, lineHeight: 18 },
  splashLogoImg: { width: 260, height: 364, alignSelf: "center", marginBottom: 20 },
  authLogoImg:   { width: 130, height: 182, alignSelf: "center", marginBottom: 20  },

  // Botones
  btnPrimary:     { width: "100%", backgroundColor: "#E8185A", borderRadius: 16, padding: 16, alignItems: "center", marginBottom: 12 },
  btnPrimaryText: { color: "white", fontSize: 16, fontWeight: "700" },
  btnOutline:     { width: "100%", borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 16, padding: 16, alignItems: "center", marginBottom: 20 },
  btnOutlineText: { color: "#F5F0EB", fontSize: 16 },

  // Auth
  authScroll:   { flexGrow: 1, padding: 24, paddingTop: 50 },
  authBack:     { marginBottom: 24 },
  authBackText: { color: "#666", fontSize: 15 },
  authLogo:     { fontSize: 36, fontWeight: "900", textAlign: "center", marginBottom: 8 },
  authTitle:    { fontSize: 22, fontWeight: "600", color: "#F5F0EB", textAlign: "center", marginBottom: 28 },
  authSwitch:   { color: "#E8185A", textAlign: "center", marginTop: 20, fontSize: 14 },
  recuperar:    { color: "#888", textAlign: "center", marginTop: 12, fontSize: 13 },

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

  // Password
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

  // Nuevo post paso 1
  imagenPickerBtn:         { width: "100%", aspectRatio: 4/5, borderRadius: 16, overflow: "hidden", marginBottom: 12, borderWidth: 1, borderColor: "#2A2A2A" },
  imagenPreview:           { width: "100%", height: "100%" },
  imagenPickerPlaceholder: { flex: 1, backgroundColor: "#1A1A1A", alignItems: "center", justifyContent: "center", gap: 8 },
  imagenPickerText:        { color: "#666", fontSize: 14 },
  imagenPickerSub:         { color: "#444", fontSize: 11 },
  videoNote:               { backgroundColor: "#1A1A1A", borderRadius: 10, padding: 10, marginBottom: 16, alignItems: "center" },
  videoNoteText:           { color: "#555", fontSize: 12 },
  mediaLabel:              { position: "absolute", bottom: 10, left: 10, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  mediaLabelText:          { color: "#fff", fontSize: 12, fontWeight: "700" },
  notificationCard:        { backgroundColor: "#131313", borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: "#1f1f1f" },
  notificationCardRead:    { opacity: 0.6 },
  notificationHead:        { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 },
  notificationTitle:       { color: "#F5F0EB", fontSize: 15, fontWeight: "700", flex: 1, marginRight: 10 },
  notificationTime:        { color: "#888", fontSize: 12 },
  notificationBody:        { color: "#ccc", fontSize: 13, lineHeight: 18 },
  tagBtn:                  { borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, marginRight: 8 },
  tagBtnActive:            { borderColor: "#E8185A", backgroundColor: "rgba(232,24,90,0.1)" },
  tagBtnText:              { color: "#888", fontSize: 13 },
  tagBtnTextActive:        { color: "#E8185A" },

  // Nuevo post paso 2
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
  topbar:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14, borderBottomWidth: 1, borderBottomColor: "#2A2A2A" },
  logo:     { fontSize: 22, fontWeight: "900" },
  topIcons: { flexDirection: "row", gap: 16 },
  iconBtn:  { padding: 4 },
  iconText: { fontSize: 22 },
  scroll:   { flex: 1 },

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

  // Reaction picker
  reactionBar: {
    position: "absolute",
    right: 58,
    bottom: 280,
    flexDirection: "row",
    backgroundColor: "rgba(12,12,12,0.97)",
    borderRadius: 32,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    elevation: 16,
  },
  reactionBubble:       { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  reactionBubbleActive: { backgroundColor: "rgba(255,255,255,0.15)" },
  reactionEmoji:        { fontSize: 26 },

  // Capa 2 lock overlay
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
  searchInput:   { backgroundColor: "#1A1A1A", borderRadius: 14, borderWidth: 1, borderColor: "#2A2A2A", color: "#F5F0EB", padding: 12 },
  searchText:    { color: "#666", fontSize: 14 },
  sectionTitle:  { fontSize: 13, color: "#888", fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", paddingHorizontal: 16, marginBottom: 12, marginTop: 4 },
  exploreGrid:   { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 12, gap: 10 },
  exploreCard:   { width: "47%", backgroundColor: "#1A1A1A", borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: "#2A2A2A" },
  exploreImg:    { width: "100%", aspectRatio: 3/4, backgroundColor: "#2a1a2e", alignItems: "center", justifyContent: "center" },
  exploreName:   { fontSize: 13, fontWeight: "600", color: "#F5F0EB" },
  exploreSubs:   { fontSize: 11, color: "#888", marginTop: 2 },
  followBtn:     { margin: 10, backgroundColor: "#E8185A", borderRadius: 10, padding: 8, alignItems: "center" },
  followBtnActive: { backgroundColor: "#2A2A2A", borderWidth: 1, borderColor: "#555" },
  followBtnText: { color: "white", fontSize: 12, fontWeight: "700" },
  followBtnTextActive: { color: "#F5F0EB" },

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
  walletCard:           { marginTop: 12, backgroundColor: "rgba(245,167,35,0.08)", borderWidth: 1, borderColor: "rgba(245,167,35,0.2)", borderRadius: 12, padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  walletLabel:          { color: "#F5A623", fontSize: 12, fontWeight: "700" },
  walletValue:          { color: "#F5F0EB", fontSize: 14, fontWeight: "700" },
  profileEmpty:         { color: "#666", fontSize: 13, marginTop: 8 },
  commentSheet:         { position: "absolute", left: 12, right: 12, bottom: 70, backgroundColor: "#0D0D0D", borderRadius: 20, padding: 16, borderWidth: 1, borderColor: "#2A2A2A", maxHeight: 360, zIndex: 10 },
  commentSheetHeader:   { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  commentSheetTitle:    { color: "#F5F0EB", fontSize: 15, fontWeight: "700" },
  commentSheetClose:    { color: "#888", fontSize: 13 },
  commentItem:          { backgroundColor: "#141414", borderRadius: 14, padding: 12, marginBottom: 10 },
  commentAuthor:        { color: "#E8185A", fontSize: 12, fontWeight: "700", marginBottom: 4 },
  commentText:          { color: "#F5F0EB", fontSize: 13, lineHeight: 18 },
  commentEmpty:         { color: "#777", fontSize: 13, textAlign: "center", marginVertical: 16 },
  commentInputRow:      { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  commentInput:         { flex: 1, backgroundColor: "#1A1A1A", borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 14, padding: 12, color: "#F5F0EB", fontSize: 14 },
  commentSendBtn:       { backgroundColor: "#E8185A", borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16 },
  commentSendText:      { color: "#fff", fontSize: 13, fontWeight: "700" },
  profileTabs:          { flexDirection: "row", gap: 12, marginTop: 16 },
  profileTab:           { flex: 1, borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 16, paddingVertical: 10, alignItems: "center" },
  profileTabActive:     { borderColor: "#E8185A", backgroundColor: "rgba(232,24,90,0.08)" },
  profileTabText:       { color: "#888", fontSize: 13, fontWeight: "700" },
  profileTabTextActive: { color: "#E8185A" },
  profileGrid:          { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
  profileGridItem:      { width: "31%", marginBottom: 10 },
  profileGridImage:     { width: "100%", aspectRatio: 1, borderRadius: 14, backgroundColor: "#111" },
  profileGridCaption:   { fontSize: 11, color: "#888", marginTop: 6 },
  profileGridPlaceholder:{ width: "100%", aspectRatio: 1, borderRadius: 14, backgroundColor: "#111", alignItems: "center", justifyContent: "center" },
  postDetailOverlay:    { position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.72)", justifyContent: "center", padding: 16, zIndex: 50 },
  postDetailCard:       { backgroundColor: "#0D0D0D", borderRadius: 22, overflow: "hidden", maxHeight: "90%", borderWidth: 1, borderColor: "#2A2A2A" },
  postDetailScroll:     { padding: 18 },
  postDetailHeader:     { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  postDetailTitle:      { fontSize: 18, fontWeight: "700", color: "#F5F0EB" },
  postDetailCloseText:  { color: "#E8185A", fontWeight: "700" },
  postDetailMedia:      { width: "100%", height: 220, borderRadius: 18, marginBottom: 14, backgroundColor: "#111" },
  postDetailMediaPlaceholder: { width: "100%", height: 220, borderRadius: 18, marginBottom: 14, backgroundColor: "#111", alignItems: "center", justifyContent: "center" },
  postDetailMediaEmoji: { fontSize: 48 },
  postDetailCaption:    { color: "#EDEDED", fontSize: 14, lineHeight: 20, marginBottom: 14 },
  postDetailMeta:       { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  postDetailMetaText:   { color: "#999", fontSize: 12 },
  postDetailActions:    { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  postDetailActionBtn:  { backgroundColor: "#1A1A1A", borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, minWidth: "48%" },
  postDetailActionText: { color: "#F5F0EB", textAlign: "center", fontWeight: "700", fontSize: 13 },

  // Acceso premium
  premiumOverlay: { position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.74)", justifyContent: "center", padding: 20, zIndex: 30 },
  premiumCard: { backgroundColor: "#141414", borderRadius: 20, padding: 20, borderWidth: 1, borderColor: "#2A2A2A" },
  premiumTitle: { color: "#F5F0EB", fontSize: 20, fontWeight: "700", marginBottom: 4 },
  premiumSubtitle: { color: "#E8185A", fontSize: 14, fontWeight: "600", marginBottom: 8 },
  premiumText: { color: "#B7B7B7", fontSize: 13, lineHeight: 19, marginBottom: 14 },
  planList: { gap: 10, marginBottom: 14 },
  planOption: { backgroundColor: "#1A1A1A", borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#2A2A2A" },
  planLabel: { color: "#F5F0EB", fontSize: 14, fontWeight: "700" },
  planDesc: { color: "#888", fontSize: 12, marginTop: 2 },
  premiumPrimaryBtn: { backgroundColor: "#E8185A", borderRadius: 14, paddingVertical: 12, alignItems: "center", marginBottom: 10 },
  premiumPrimaryText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  premiumSecondaryBtn: { borderWidth: 1, borderColor: "#2A2A2A", borderRadius: 14, paddingVertical: 12, alignItems: "center" },
  premiumSecondaryText: { color: "#F5F0EB", fontSize: 13 },

  // Nav inferior
  bottomNav:   { flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingVertical: 10, paddingBottom: 16, borderTopWidth: 1, borderTopColor: "#2A2A2A", backgroundColor: "#0D0D0D" },
  navItem:     { alignItems: "center", paddingHorizontal: 10 },
  navIcon:     { fontSize: 22 },
  navLabel:    { fontSize: 10, color: "#888", marginTop: 2 },
  navActive:   { color: "#E8185A" },
  navPostBtn:  { width: 48, height: 48, borderRadius: 24, backgroundColor: "#E8185A", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  navPostText: { color: "white", fontSize: 26, fontWeight: "300", lineHeight: 30 },
});