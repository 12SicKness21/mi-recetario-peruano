import React, { useState, useEffect, useMemo } from 'react';
import { Search, Calendar, Settings, ChevronLeft, Play, Plus, X, Wand2, Save, RotateCcw, Lock, FilePlus, Trash2, ChefHat, Info, ShoppingCart, Check, List, CheckCircle } from 'lucide-react';

// --- DATOS INICIALES ---
const INITIAL_CSV = `Plato,Componente,Ingredientes,Procedimiento,Fuente
1. Causa Acevichada,Masa de Causa,"Papas amarillas, Aceite vegetal, Pasta de ají con ajos confitados, Jugo de limón, Sal.","Cocer las papas a vapor, pelarlas y prensarlas en caliente. El ají y el ajo se cocinan a fuego bajo hasta que estén blanditos y se licúan para hacer la pasta. Amasar la preparación para integrar los ingredientes.",https://youtu.be/c2WpDG4O1gI
,Leche de Tigre,"Pescado (mermas), Cebolla morada, Apio, Kion, Ajo, Ají limo, Rocoto, Sal, Agua de cebolla, Jugo de limón (sutil), Cubitos de hielo, Tallos de culantro.","Se utiliza agua de cebolla en lugar de fumet para darle más tiempo de vida y aroma. Licuar la mezcla. Agregar los tallos de culantro al final...",
,Ceviche / Emplatado,"Lomito de pescado, Sal, Rocoto, Culantro, Ají limo, Cebolla, Jugo de limón, Mayonesa casera, Tomates, Palta (aguacate), Alcaparras, Aceite de oliva.","Sazonar el pescado con un punto de sal para drenar las sales higroscópicas...",
Estofado de Pollo,Preparación del Pollo,"Piezas de pollo entero, Salmuera al 10%.","Limpiar y embellecer los huesos (técnica mayoné). Sellar las piezas comenzando por la piel...",https://youtu.be/HXpfoBcTLcc
,Aderezo y Guiso,"Cebolla, Ajo, Laurel, Hongos secos, Orégano tacneño, Sal, Comino, Pimienta, Ají panca, Pasta de tomate, Tomate rallado, Vino blanco seco, Papas Canchan, Zanahorias, Pasas, Alverjitas.","Sofreír la cebolla primero para proteger el ajo. Desglasar con vino blanco seco...",
,Arroz Blanco,"Aceite, Ajo, Sal, Arroz, Agua.","Granear el arroz...",
Lomo Saltado,Saltado,"Lomo fino, Cebolla roja, Tomate, Ají amarillo, Sillao, Vinagre tinto, Culantro, Sal, Pimienta, Comino.","Saltear a fuego muy alto...",https://youtu.be/example
,Guarnición,"Papas amarillas, Aceite vegetal, Arroz, Choclo desgranado.","Freír papas doble cocción...",`;

// --- UTILIDADES ---

const normalizeText = (text) => {
  if (!text) return '';
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
};

const parseCSV = (text) => {
  const rows = [];
  let currentRow = [];
  let currentCell = '';
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentCell += '"'; 
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (currentCell || currentRow.length > 0) {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      }
      if (char === '\r' && nextChar === '\n') i++;
    } else {
      currentCell += char;
    }
  }
  if (currentCell || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  const data = [];
  let lastPlato = '';

  for (let i = 1; i < rows.length; i++) {
    const cleanRow = rows[i];
    if (cleanRow.length < 2) continue;

    let currentPlato = cleanRow[0];
    if (currentPlato) {
      currentPlato = currentPlato.replace(/^\d+\.\s*/, '');
    }

    if (!currentPlato && lastPlato) {
      currentPlato = lastPlato;
    } else if (currentPlato) {
      lastPlato = currentPlato;
    }

    const ingredsRaw = cleanRow[2] || "";
    const ingredsList = ingredsRaw.split(',')
      .map(i => i.trim().replace(/\.$/, ''))
      .filter(i => i);

    data.push({
      plato: currentPlato,
      componente: cleanRow[1],
      ingredientes: ingredsList,
      procedimiento: cleanRow[3] || '',
      fuente: cleanRow[4] || ''
    });
  }

  const grouped = {};
  data.forEach(item => {
    if (!grouped[item.plato]) {
      grouped[item.plato] = {
        nombre: item.plato,
        fuente: item.fuente,
        componentes: [],
        totalIngredientes: new Set()
      };
    }
    if (item.fuente && !grouped[item.plato].fuente) grouped[item.plato].fuente = item.fuente;
    
    grouped[item.plato].componentes.push({
      nombre: item.componente,
      ingredientes: item.ingredientes,
      procedimiento: item.procedimiento
    });

    item.ingredientes.forEach(ing => grouped[item.plato].totalIngredientes.add(ing));
  });

  return Object.values(grouped).map(g => ({
    ...g,
    totalIngredientes: Array.from(g.totalIngredientes)
  }));
};

const getYoutubeID = (url) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
};

const getYoutubeThumbnail = (url) => {
  const id = getYoutubeID(url);
  if (!id) return null;
  return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
};

// --- COMPONENTES ---

export default function App() {
  const [view, setView] = useState('home'); 
  const [csvData, setCsvData] = useState(INITIAL_CSV);
  const [recipes, setRecipes] = useState([]);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [detailTab, setDetailTab] = useState('instructions'); // 'instructions' | 'chef'
  
  const [myIngredients, setMyIngredients] = useState([]); 
  const [inputValue, setInputValue] = useState('');
  
  const [staples, setStaples] = useState([
    'Sal', 'Azúcar', 'Aceite', 'Ajo', 'Cebolla', 'Pimienta', 'Comino', 'Agua'
  ]);
  const [activeStaples, setActiveStaples] = useState(['Sal', 'Aceite', 'Ajo', 'Agua']); 
  const [newStapleVal, setNewStapleVal] = useState('');

  // Carrito de compras
  const [shoppingList, setShoppingList] = useState([]);

  const [adminPass, setAdminPass] = useState('');
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [manualForm, setManualForm] = useState({
    plato: '', componente: '', ingredientes: '', procedimiento: '', fuente: ''
  });

  const [calendar, setCalendar] = useState({
    Lunes: null, Martes: null, Miércoles: null, Jueves: null, Viernes: null, Sábado: null, Domingo: null
  });
  const [prefGenre, setPrefGenre] = useState('Pollo');

  useEffect(() => {
    const savedCSV = localStorage.getItem('recetas_peruanas_csv');
    const savedStaples = JSON.parse(localStorage.getItem('recetas_peruanas_staples'));
    const savedShopping = JSON.parse(localStorage.getItem('recetas_peruanas_shopping'));
    
    if (savedCSV) {
      setCsvData(savedCSV);
      setRecipes(parseCSV(savedCSV));
    } else {
      setRecipes(parseCSV(INITIAL_CSV));
    }

    if (savedStaples) setStaples(savedStaples);
    if (savedShopping) setShoppingList(savedShopping);
  }, []);

  useEffect(() => {
    localStorage.setItem('recetas_peruanas_staples', JSON.stringify(staples));
  }, [staples]);

  useEffect(() => {
    localStorage.setItem('recetas_peruanas_shopping', JSON.stringify(shoppingList));
  }, [shoppingList]);

  const calculateMatch = (recipe) => {
    if (!recipe.totalIngredientes.length) return 0;
    let matchCount = 0;
    
    const userHasNormalized = [...myIngredients, ...activeStaples].map(i => normalizeText(i));

    recipe.totalIngredientes.forEach(recIng => {
      const recIngNorm = normalizeText(recIng);
      const hasItem = userHasNormalized.some(userIng => recIngNorm.includes(userIng));
      if (hasItem) matchCount++;
    });

    return Math.round((matchCount / recipe.totalIngredientes.length) * 100);
  };

  const rankedRecipes = useMemo(() => {
    return recipes.map(r => ({
      ...r,
      match: calculateMatch(r)
    })).sort((a, b) => b.match - a.match);
  }, [recipes, myIngredients, activeStaples]);

  // --- HANDLERS ---

  const addIngredient = () => {
    if (inputValue.trim()) {
      setMyIngredients([...myIngredients, inputValue.trim()]);
      setInputValue('');
    }
  };

  const removeIngredient = (ing) => {
    setMyIngredients(myIngredients.filter(i => i !== ing));
  };

  const toggleStaple = (staple) => {
    if (activeStaples.includes(staple)) {
      setActiveStaples(activeStaples.filter(s => s !== staple));
    } else {
      setActiveStaples([...activeStaples, staple]);
    }
  };

  const addNewStaple = () => {
    if (newStapleVal.trim() && !staples.includes(newStapleVal.trim())) {
      setStaples([...staples, newStapleVal.trim()]);
      setNewStapleVal('');
    }
  };

  const deleteStaple = (stapleToDelete) => {
    if(confirm(`¿Eliminar "${stapleToDelete}" de los básicos?`)){
      setStaples(staples.filter(s => s !== stapleToDelete));
      setActiveStaples(activeStaples.filter(s => s !== stapleToDelete));
    }
  };

  // Carrito Handlers
  const addToCart = (ingredientName) => {
    // Evitar duplicados
    if (!shoppingList.some(item => item.name === ingredientName)) {
      setShoppingList([...shoppingList, { name: ingredientName, checked: false }]);
    }
  };

  const toggleCartItem = (idx) => {
    const newList = [...shoppingList];
    newList[idx].checked = !newList[idx].checked;
    setShoppingList(newList);
  };

  const removeCartItem = (idx) => {
    const newList = shoppingList.filter((_, i) => i !== idx);
    setShoppingList(newList);
  };

  const moveMissingToHave = (ingName) => {
    // Mover de "Faltante" a "Tengo"
    setMyIngredients([...myIngredients, ingName]);
  };

  const generateMenu = () => {
    const days = Object.keys(calendar);
    const newCalendar = { ...calendar };
    const relevantRecipes = recipes.filter(r => 
      normalizeText(JSON.stringify(r)).includes(normalizeText(prefGenre))
    );
    const pool = relevantRecipes.length > 0 ? relevantRecipes : recipes;

    days.forEach(day => {
      const randomRecipe = pool[Math.floor(Math.random() * pool.length)];
      newCalendar[day] = randomRecipe;
    });
    setCalendar(newCalendar);
  };

  const saveCsv = (newData) => {
    setCsvData(newData);
    setRecipes(parseCSV(newData));
    localStorage.setItem('recetas_peruanas_csv', newData);
    alert('Base de datos actualizada');
  };

  const handleAdminLogin = () => {
    if (adminPass === 'Juanma21') {
      setIsAdminAuth(true);
    } else {
      alert('Contraseña incorrecta');
    }
  };

  const addManualRecipe = () => {
    if (!manualForm.plato || !manualForm.componente) {
      alert('El nombre del plato y el componente son obligatorios');
      return;
    }
    const safeIng = `"${manualForm.ingredientes.replace(/"/g, '""')}"`;
    const safeProc = `"${manualForm.procedimiento.replace(/"/g, '""')}"`;
    const newLine = `\n${manualForm.plato},${manualForm.componente},${safeIng},${safeProc},${manualForm.fuente}`;
    const newData = csvData + newLine;
    
    saveCsv(newData);
    setManualForm({ plato: '', componente: '', ingredientes: '', procedimiento: '', fuente: '' });
  };

  // --- VISTAS ---

  const renderHome = () => (
    <div className="space-y-6 pb-24 px-4 pt-6">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Hola, Chef 👨‍🍳</h1>
          <p className="text-gray-400 text-sm">¿Qué ingredientes tienes hoy?</p>
        </div>
        <div className="w-10 h-10 bg-orange-600 rounded-full flex items-center justify-center text-white font-bold shadow-lg shadow-orange-900/50">
          JM
        </div>
      </div>

      <div className="relative">
        <input
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addIngredient()}
          placeholder="Ej: Pollo, Limón, Papa..."
          className="w-full bg-[#1E1E1E] text-white border border-[#333] rounded-2xl pl-4 pr-12 py-4 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all placeholder-gray-500"
        />
        <button 
          onClick={addIngredient}
          className="absolute right-2 top-2 bottom-2 bg-orange-600 text-white p-2 rounded-xl hover:bg-orange-700 transition-colors"
        >
          <Plus size={20} />
        </button>
      </div>
        
      {myIngredients.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {myIngredients.map((ing, i) => (
            <span key={i} className="bg-orange-500/20 border border-orange-500/30 text-orange-200 px-3 py-1 rounded-full text-sm flex items-center gap-2 animate-fadeIn">
              {ing}
              <button onClick={() => removeIngredient(ing)} className="hover:text-white"><X size={14} /></button>
            </span>
          ))}
        </div>
      )}

      <div className="bg-[#1E1E1E] p-4 rounded-2xl border border-[#333]">
        <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-3 flex items-center gap-2">
          <Info size={12}/> Básicos de Despensa
        </h3>
        <div className="flex flex-wrap gap-2 mb-3">
          {staples.map((staple) => {
            const isActive = activeStaples.includes(staple);
            return (
              <div key={staple} className="relative group">
                <button
                  onClick={() => toggleStaple(staple)}
                  className={`text-xs py-2 px-3 rounded-lg border transition-all duration-200 ${
                    isActive 
                      ? 'bg-green-900/40 border-green-500/50 text-green-300 font-semibold' 
                      : 'bg-[#2A2A2A] border-transparent text-gray-500 hover:border-gray-600'
                  }`}
                >
                  {staple}
                </button>
                <button 
                  onClick={(e) => { e.stopPropagation(); deleteStaple(staple); }}
                  className="absolute -top-2 -right-1 bg-red-600 text-white rounded-full p-0.5 hidden group-hover:block shadow-sm"
                >
                  <X size={8} />
                </button>
              </div>
            );
          })}
          
          <div className="flex items-center gap-1 bg-[#2A2A2A] rounded-lg px-2 border border-dashed border-gray-600">
             <input 
              className="bg-transparent text-white text-xs w-16 py-2 focus:outline-none"
              placeholder="+ Nuevo"
              value={newStapleVal}
              onChange={(e) => setNewStapleVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addNewStaple()}
             />
             <button onClick={addNewStaple} className="text-gray-400 hover:text-white"><Plus size={12}/></button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-bold text-xl text-white mb-4">Recetas Sugeridas</h3>
        <div className="space-y-4">
          {rankedRecipes.slice(0, 5).map((recipe, idx) => {
             const thumbnail = getYoutubeThumbnail(recipe.fuente);
             return (
              <div 
                key={idx}
                onClick={() => { setSelectedRecipe(recipe); setDetailTab('instructions'); setView('detail'); }}
                className="group bg-[#1E1E1E] rounded-2xl overflow-hidden shadow-lg border border-[#333] hover:border-orange-500/50 transition-all cursor-pointer relative"
              >
                <div className="h-32 w-full bg-gray-800 relative overflow-hidden">
                  {thumbnail ? (
                    <img src={thumbnail} alt={recipe.nombre} className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gray-800 text-gray-600">
                      <ChefHat size={32} />
                    </div>
                  )}
                  <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-md text-white text-xs font-bold px-3 py-1 rounded-full border border-white/10 flex items-center gap-1">
                     <span className={recipe.match > 70 ? 'text-green-400' : 'text-yellow-400'}>{recipe.match}%</span> Match
                  </div>
                </div>

                <div className="p-4 relative">
                  <h4 className="font-bold text-lg text-white mb-1 group-hover:text-orange-400 transition-colors">{recipe.nombre}</h4>
                  <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">
                    {recipe.totalIngredientes.join(', ')}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  // --- DETALLE: CHEF vs INSTRUCCIONES ---
  const renderDetail = () => {
    if (!selectedRecipe) return null;
    const videoId = getYoutubeID(selectedRecipe.fuente);

    // Lógica para separar ingredientes en "Tengo" y "Faltan"
    const userHasNormalized = [...myIngredients, ...activeStaples].map(i => normalizeText(i));
    const missingIngredients = [];
    const havingIngredients = [];

    selectedRecipe.totalIngredientes.forEach(ing => {
      if (userHasNormalized.some(u => normalizeText(ing).includes(u))) {
        havingIngredients.push(ing);
      } else {
        missingIngredients.push(ing);
      }
    });

    return (
      <div className="bg-[#121212] min-h-full pb-20 text-white flex flex-col h-full">
        {/* Header */}
        <div className="sticky top-0 bg-[#121212]/95 backdrop-blur-md z-30 flex items-center p-4 border-b border-[#333]">
          <button onClick={() => setView('home')} className="p-2 rounded-full bg-[#2A2A2A] hover:bg-[#333] transition-colors">
             <ChevronLeft size={20} className="text-white" />
          </button>
          <h2 className="font-bold text-lg flex-1 text-center truncate px-4">{selectedRecipe.nombre}</h2>
          <div className="w-10"></div> 
        </div>

        {/* Tabs Switcher (Chef vs Instrucciones) */}
        <div className="px-4 py-3 bg-[#121212]">
          <div className="bg-[#2A2A2A] p-1 rounded-xl flex">
            <button 
              onClick={() => setDetailTab('instructions')}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${detailTab === 'instructions' ? 'bg-[#333] text-white shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}
            >
              Instrucciones
            </button>
            <button 
              onClick={() => setDetailTab('chef')}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${detailTab === 'chef' ? 'bg-[#333] text-white shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}
            >
              <ChefHat size={16} /> Chef
            </button>
          </div>
        </div>

        {/* CONTENT */}
        <div className="flex-1 overflow-y-auto">
          
          {/* VISTA INSTRUCCIONES (Clásica) */}
          {detailTab === 'instructions' && (
            <div className="animate-fadeIn">
              {/* Video */}
              <div className="w-full aspect-video bg-black shadow-2xl mb-4">
                {videoId ? (
                  <iframe 
                    width="100%" height="100%" 
                    src={`https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`} 
                    title="Video" frameBorder="0" allowFullScreen
                  ></iframe>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-600"><span className="text-sm">Video no disponible</span></div>
                )}
              </div>

              <div className="p-5 space-y-8">
                {selectedRecipe.componentes.map((comp, idx) => (
                  <div key={idx} className="relative border-l-2 border-orange-600/30 pl-6 pb-2">
                    <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-orange-600 border-4 border-[#121212]"></div>
                    <h3 className="font-bold text-orange-500 text-lg mb-4 uppercase tracking-wider">{comp.nombre || 'Preparación'}</h3>
                    
                    <div className="mb-5 bg-[#1E1E1E] p-4 rounded-xl border border-[#333]">
                      <h4 className="font-semibold text-gray-300 mb-3 text-sm flex items-center gap-2"><span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span> Ingredientes</h4>
                      <ul className="grid grid-cols-1 gap-2 text-sm text-gray-400">
                        {comp.ingredientes.map((ing, i) => (
                          <li key={i} className="flex items-start gap-2 leading-relaxed">• {ing}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="text-sm text-gray-300 leading-7 whitespace-pre-wrap">
                      <h4 className="font-semibold text-white mb-2 text-sm">Procedimiento:</h4>
                      {comp.procedimiento}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VISTA CHEF (Gestión Ingredientes) */}
          {detailTab === 'chef' && (
            <div className="p-6 animate-fadeIn space-y-6">
              <div className="bg-[#1E1E1E] p-6 rounded-2xl border border-[#333] text-center">
                <div className="text-4xl font-bold text-white mb-1">{calculateMatch(selectedRecipe)}%</div>
                <div className="text-sm text-gray-500">Coincidencia con tu cocina</div>
              </div>

              {/* FALTAN */}
              <div>
                <h3 className="text-red-400 font-bold mb-3 flex items-center gap-2 uppercase text-xs tracking-wider">
                  <X size={14} className="bg-red-500/20 p-0.5 rounded-full"/> Te faltan ({missingIngredients.length})
                </h3>
                <div className="space-y-2">
                  {missingIngredients.map((ing, i) => (
                    <div key={i} className="flex items-center justify-between bg-[#1E1E1E] p-3 rounded-xl border border-red-900/30 group">
                      <div 
                        onClick={() => moveMissingToHave(ing)}
                        className="flex-1 text-sm text-gray-300 cursor-pointer hover:text-white transition-colors flex items-center gap-2"
                      >
                         <span className="w-4 h-4 rounded-full border border-gray-600 group-hover:bg-green-500/20 group-hover:border-green-500 transition-all"></span>
                         {ing}
                      </div>
                      <button 
                        onClick={() => addToCart(ing)}
                        className="bg-orange-600/10 text-orange-500 p-2 rounded-lg hover:bg-orange-600 hover:text-white transition-all"
                        title="Agregar al Carrito"
                      >
                        <ShoppingCart size={16} />
                      </button>
                    </div>
                  ))}
                  {missingIngredients.length === 0 && <p className="text-sm text-gray-500 italic">¡Tienes todo lo necesario!</p>}
                </div>
              </div>

              {/* TIENES */}
              <div>
                <h3 className="text-green-400 font-bold mb-3 flex items-center gap-2 uppercase text-xs tracking-wider">
                  <Check size={14} className="bg-green-500/20 p-0.5 rounded-full"/> Ya tienes ({havingIngredients.length})
                </h3>
                <div className="space-y-2 opacity-60">
                  {havingIngredients.map((ing, i) => (
                    <div key={i} className="flex items-center gap-3 bg-[#1E1E1E] p-3 rounded-xl border border-[#333]">
                      <CheckCircle size={16} className="text-green-500" />
                      <span className="text-sm text-gray-400 line-through">{ing}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderCart = () => (
    <div className="p-4 pb-24 pt-6 min-h-full">
      <h1 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
        <ShoppingCart className="text-orange-500" /> Carrito de Compras
      </h1>

      {shoppingList.length === 0 ? (
        <div className="text-center py-20 opacity-30">
          <ShoppingCart size={64} className="mx-auto mb-4" />
          <p>Tu carrito está vacío</p>
        </div>
      ) : (
        <div className="space-y-2">
          {shoppingList.map((item, idx) => (
            <div 
              key={idx} 
              className={`flex items-center justify-between p-4 rounded-xl border transition-all ${item.checked ? 'bg-[#121212] border-[#333] opacity-50' : 'bg-[#1E1E1E] border-[#333]'}`}
            >
              <div 
                onClick={() => toggleCartItem(idx)}
                className="flex items-center gap-3 flex-1 cursor-pointer"
              >
                <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${item.checked ? 'bg-green-500 border-green-500' : 'border-gray-500'}`}>
                  {item.checked && <Check size={12} className="text-black" />}
                </div>
                <span className={`text-sm ${item.checked ? 'line-through text-gray-500' : 'text-gray-200'}`}>
                  {item.name}
                </span>
              </div>
              <button onClick={() => removeCartItem(idx)} className="text-gray-600 hover:text-red-500">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderAdmin = () => {
    if (!isAdminAuth) {
      return (
        <div className="h-full flex flex-col items-center justify-center p-6 space-y-6 text-center">
          <div className="bg-[#1E1E1E] p-6 rounded-full text-orange-500 shadow-2xl shadow-orange-900/20 border border-[#333]">
            <Lock size={40} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Zona Privada</h2>
            <p className="text-sm text-gray-500">Acceso restringido para administración</p>
          </div>
          <div className="w-full max-w-xs space-y-3">
             <input type="password" placeholder="Contraseña" className="w-full bg-[#1E1E1E] border border-[#333] text-white p-3 rounded-xl focus:border-orange-500 focus:outline-none transition-colors text-center" value={adminPass} onChange={(e) => setAdminPass(e.target.value)} />
            <button onClick={handleAdminLogin} className="w-full bg-orange-600 hover:bg-orange-700 text-white py-3 rounded-xl font-bold transition-colors">Desbloquear</button>
          </div>
        </div>
      );
    }
    return (
      <div className="p-4 pb-24 space-y-6 pt-6">
        <h2 className="text-2xl font-bold text-white mb-6">Panel de Control</h2>
        <div className="bg-[#1E1E1E] p-5 rounded-2xl border border-[#333] shadow-lg">
          <h3 className="font-bold text-orange-500 mb-4 flex items-center gap-2"><FilePlus size={18}/> Nueva Receta</h3>
          <div className="space-y-3">
            <input className="w-full bg-[#2A2A2A] border border-[#333] text-white p-3 rounded-xl text-sm focus:border-orange-500 focus:outline-none" placeholder="Nombre del Plato" value={manualForm.plato} onChange={e => setManualForm({...manualForm, plato: e.target.value})} />
            <input className="w-full bg-[#2A2A2A] border border-[#333] text-white p-3 rounded-xl text-sm focus:border-orange-500 focus:outline-none" placeholder="Componente" value={manualForm.componente} onChange={e => setManualForm({...manualForm, componente: e.target.value})} />
            <input className="w-full bg-[#2A2A2A] border border-[#333] text-white p-3 rounded-xl text-sm focus:border-orange-500 focus:outline-none" placeholder="Ingredientes" value={manualForm.ingredientes} onChange={e => setManualForm({...manualForm, ingredientes: e.target.value})} />
            <textarea className="w-full bg-[#2A2A2A] border border-[#333] text-white p-3 rounded-xl text-sm h-32 focus:border-orange-500 focus:outline-none" placeholder="Procedimiento..." value={manualForm.procedimiento} onChange={e => setManualForm({...manualForm, procedimiento: e.target.value})} />
            <input className="w-full bg-[#2A2A2A] border border-[#333] text-white p-3 rounded-xl text-sm focus:border-orange-500 focus:outline-none" placeholder="Link de YouTube" value={manualForm.fuente} onChange={e => setManualForm({...manualForm, fuente: e.target.value})} />
            <button onClick={addManualRecipe} className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-bold text-sm transition-colors mt-2">Guardar</button>
          </div>
        </div>
        <div className="bg-[#1E1E1E] p-5 rounded-2xl border border-[#333]">
          <h3 className="font-bold text-gray-400 mb-3 text-sm uppercase tracking-wider">Edición Masiva (CSV)</h3>
          <textarea className="w-full h-32 p-3 text-xs font-mono bg-[#2A2A2A] border border-[#333] text-gray-300 rounded-xl mb-4 focus:outline-none" value={csvData} onChange={(e) => setCsvData(e.target.value)} />
          <div className="flex gap-3">
            <button onClick={() => saveCsv(csvData)} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-bold flex justify-center items-center gap-2 text-sm"><Save size={18} /> Actualizar</button>
            <button onClick={() => { if(confirm('¿Restaurar original?')) { setCsvData(INITIAL_CSV); saveCsv(INITIAL_CSV); }}} className="bg-[#333] text-gray-300 px-4 rounded-xl hover:bg-[#444]"><RotateCcw size={18} /></button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#000] sm:py-8 flex items-center justify-center font-sans">
      <div className="bg-[#121212] w-full max-w-md h-[100dvh] sm:h-[800px] sm:rounded-3xl shadow-2xl shadow-orange-900/10 overflow-hidden relative flex flex-col border border-[#333]">
        <div className="flex-1 overflow-y-auto scrollbar-hide">
          {view === 'home' && renderHome()}
          {view === 'detail' && renderDetail()}
          {view === 'cart' && renderCart()}
          {view === 'calendar' && (
            <div className="pb-24 pt-6 px-4">
              <div className="mb-6"><h1 className="text-2xl font-bold text-white">Planificador</h1><p className="text-sm text-gray-500">Organiza tu semana</p></div>
              <div className="bg-[#1E1E1E] p-4 rounded-2xl border border-[#333] mb-6">
                <label className="text-xs font-bold text-orange-500 uppercase">Preferencia</label>
                <div className="flex gap-2 mt-2">
                  <input value={prefGenre} onChange={(e) => setPrefGenre(e.target.value)} className="flex-1 bg-[#2A2A2A] border border-[#333] text-white rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-orange-500" placeholder="Ej: Pescado..." />
                  <button onClick={generateMenu} className="bg-orange-600 text-white px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-bold shadow-lg hover:bg-orange-700 transition-colors"><Wand2 size={16} /> Generar</button>
                </div>
              </div>
              <div className="space-y-3">
                {Object.entries(calendar).map(([day, recipe]) => (
                  <div key={day} className="flex items-center gap-4 bg-[#1E1E1E] p-3 rounded-xl border border-[#333]">
                     <div className="w-12 h-12 bg-[#2A2A2A] rounded-lg flex items-center justify-center font-bold text-orange-500 text-xs uppercase border border-[#333]">{day.substring(0, 3)}</div>
                     <div className="flex-1">
                       {recipe ? (<><div className="font-bold text-gray-200 text-sm">{recipe.nombre}</div><div className="text-xs text-gray-500 truncate w-40">{recipe.totalIngredientes.slice(0, 2).join(', ')}...</div></>) : <span className="text-gray-600 text-sm italic">Libre</span>}
                     </div>
                     {recipe && <button onClick={() => { setSelectedRecipe(recipe); setDetailTab('instructions'); setView('detail'); }} className="text-orange-500 bg-orange-500/10 p-2 rounded-lg hover:bg-orange-500 hover:text-white transition-all"><Play size={16} /></button>}
                  </div>
                ))}
              </div>
            </div>
          )}
          {view === 'admin' && renderAdmin()}
        </div>

        {view !== 'detail' && (
          <div className="absolute bottom-0 w-full bg-[#121212]/90 backdrop-blur-xl border-t border-[#333] flex justify-around py-4 pb-6 z-50">
            <button onClick={() => setView('home')} className={`flex flex-col items-center gap-1 transition-colors ${view === 'home' ? 'text-orange-500' : 'text-gray-600 hover:text-gray-400'}`}><Search size={22} /><span className="text-[10px] font-bold">Cocina</span></button>
            <button onClick={() => setView('calendar')} className={`flex flex-col items-center gap-1 transition-colors ${view === 'calendar' ? 'text-orange-500' : 'text-gray-600 hover:text-gray-400'}`}><Calendar size={22} /><span className="text-[10px] font-bold">Plan</span></button>
            <button onClick={() => setView('cart')} className={`flex flex-col items-center gap-1 transition-colors ${view === 'cart' ? 'text-orange-500' : 'text-gray-600 hover:text-gray-400'}`}><ShoppingCart size={22} /><span className="text-[10px] font-bold">Carrito</span></button>
            <button onClick={() => setView('admin')} className={`flex flex-col items-center gap-1 transition-colors ${view === 'admin' ? 'text-orange-500' : 'text-gray-600 hover:text-gray-400'}`}><Settings size={22} /><span className="text-[10px] font-bold">Admin</span></button>
          </div>
        )}
      </div>
    </div>
  );
}