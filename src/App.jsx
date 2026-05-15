import { useState, useEffect } from 'react';
import { cargarEpub } from './assets/epubParser';

import Header from './components/Header';
import Reader from './components/Reader';
import Sidebar from './components/Sidebar';
import Library from './components/Library';
import Glossary from './components/Glossary';

import './assets/global.css';
import './assets/App.css'

////////////////////////////////////////////////////////////////////////////////////////////////
//                          Definición de las variables estáticas
////////////////////////////////////////////////////////////////////////////////////////////////

// Lista de libros disponibles
const listaLibros = [
    { id: 1, archivo: '/books/en_1.epub', idioma: 'en' },
    { id: 2, archivo: '/books/en_2.epub', idioma: 'en' },
    { id: 3, archivo: '/books/en_3.epub', idioma: 'en' },
    { id: 4, archivo: '/books/fr_1.epub', idioma: 'fr' },
    { id: 5, archivo: '/books/fr_2.epub', idioma: 'fr' },
    { id: 6, archivo: '/books/fr_3.epub', idioma: 'fr' },
    { id: 7, archivo: '/books/es_1.epub', idioma: 'es' },
    { id: 8, archivo: '/books/es_2.epub', idioma: 'es' },
    { id: 9, archivo: '/books/es_3.epub', idioma: 'es' },
    { id: 10, archivo: '/books/de_1.epub', idioma: 'de' },
    { id: 11, archivo: '/books/de_2.epub', idioma: 'de' },
    { id: 12, archivo: '/books/de_3.epub', idioma: 'de' }
];

function App() {
    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                          Definición de las variables necesarias
    ////////////////////////////////////////////////////////////////////////////////////////////////

    const [vistaActual, setVistaActual] = useState('library'); // Controla la vista actual (library/reader/glossary)
    const [idiomaUsuario, setIdiomaUsuario] = useState('es'); // Idioma de traducción
    const [idiomaAprendizaje, setIdiomaAprendizaje] = useState('en'); // Idioma que queremos aprender

    // Estado de las preferencias del lector
    const [tamanoTexto, setTamanoTexto] = useState(() => {
        const tamanoGuardado = localStorage.getItem('LexisLumen_textSize');
        return tamanoGuardado ? parseInt(tamanoGuardado) : 18;
    });
    const [fuenteTexto, setFuenteTexto] = useState(() => {
        const fuenteGuardada = localStorage.getItem('LexisLumen_fontFamily');
        return fuenteGuardada ? fuenteGuardada : 'app_fuenteSerif';
    });
    const [temaActual, setTemaActual] = useState(() => {
        const temaGuardado = localStorage.getItem('LexisLumen_theme');
        return temaGuardado ? temaGuardado : 'light';
    });

    // Datos de biblioteca y controla el libro actual que estamos leyendo
    const [libros, setLibros] = useState([]);
    const [estaCargandoLibros, setEstaCargandoLibros] = useState(true);
    const [libroActual, setLibroActual] = useState({});

    // Las palabras que el usuario ha marcado
    // Estructura: { "idLibro": { "capitulo-indice": { palabraOriginal, fraseCompleta, traduccion, idGrupo, esCentro } } }
    const [palabrasMarcadasPorLibro, setPalabrasMarcadasPorLibro] = useState(() => {
        // Leemos el localStorage para recuperar las palabras almacenadas
        const marcasGuardadas = localStorage.getItem('LexisLumen_markedWords');
        return marcasGuardadas ? JSON.parse(marcasGuardadas) : {};
    });

    // Lista de glosario
    const [glosario, setGlosario] = useState(() => {
        // Leemos el localStorage para recuperar los datos del glosario
        const glosarioGuardado = localStorage.getItem('LexisLumen_glossary');
        return glosarioGuardado ? JSON.parse(glosarioGuardado) : [];
    });

    // El progreso de lectura del libro
    const [progresoLectura, setProgresoLectura] = useState(() => {
        // Leemos el localStorage para recuperar los datos del progreso
        const progresoGuardado = localStorage.getItem('LexisLumen_progress');
        return progresoGuardado ? JSON.parse(progresoGuardado) : {};
    });

    // La clave API de DeepL
    const [claveApi, setClaveApi] = useState(() => {
        return localStorage.getItem('LexisLumen_apiKey') || '';
    });

    // El estado para saber si la clave introducida es válida
    // Su posible valor: vacia, comprobando, valida o invalida
    const [estadoClaveApi, setEstadoClaveApi] = useState('vacia');

    // Estado del panel lateral
    const [panelLateralAbierto, setPanelLateralAbierto] = useState(false); // Si el panel está abierto o cerrado
    const [datosPalabraSeleccionada, setDatosPalabraSeleccionada] = useState(null); // La información de la palabra marcada

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                                     Efectos de React
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // Cargar los libros EPUB preparados
    useEffect(() => {
        const cargarLibrosDemo = async () => {
            setEstaCargandoLibros(true);
            try {
                const librosCargados = [];

                // Cargar todos los archivos .epub que hemos definido anteriormente
                for (const libro of listaLibros) {
                    const respuesta = await fetch(libro.archivo); // Descarga el archivo del libro
                    if (!respuesta.ok) continue; // Si falla, pasa al siguiente

                    // Convierte el archivo en formato binario
                    const arrayBuffer = await respuesta.arrayBuffer();

                    // Aplicar nuestra función cargarEpub para parsear el archivo en capítulos legibles
                    const libroParseado = await cargarEpub(arrayBuffer);

                    // Guardar los datos necesarios del libro
                    librosCargados.push({
                        id: libro.id,
                        idioma: libro.idioma,
                        instancia: libroParseado.instancia,
                        metadatos: libroParseado.metadatos,
                        capitulos: libroParseado.capitulos
                    });
                }

                setLibros(librosCargados); // Actualiza y guarda los libros en el estado setLibros

            } catch (error) {
                console.error("Error loading books:", error);

            } finally {
                setEstaCargandoLibros(false); // Finalmente, terminamos el estado de carga
            }
        };

        cargarLibrosDemo();

    }, []); // Ponemos[] para que se ejecute solo una vez (cuando se abre la página por primera vez)

    // Comprobar si la clave introducida por el usuario es válida
    useEffect(() => {

        // Si la clave está vacía o son espacios
        if (!claveApi || claveApi.trim() === '') {
            setEstadoClaveApi('vacia'); // Actualizamos el estado como 'vacia'
            return;
        }

        // Empezamos a comprobar la clave introducida
        const comprobarClave = async () => {

            setEstadoClaveApi('comprobando'); // Actualizamos el estado como 'comprobando'

            try {
                // Las claves de cuentas gratuitas terminan en ":fx"
                // Preguntamos a DeepL cuántos caracteres han gastado hoy (sirve para validar la clave)
                const urlPuente = claveApi.endsWith(':fx')
                    ? '/deepl-free/usage'
                    : '/deepl-pro/usage';

                // Enviamos la petición con nuestra clave oculto en la cabecera
                const respuesta = await fetch(urlPuente, {
                    method: 'GET',
                    headers: { 'Authorization': `DeepL-Auth-Key ${claveApi}` }
                });

                // Según la respuesta del DeepL, podemos identificar si la clave introducida es válida o no
                if (respuesta.ok) {
                    setEstadoClaveApi('valida'); // Actualizar el estado como 'valida'
                } else {
                    setEstadoClaveApi('invalida'); // Actualizar el estado como 'invalida'
                }

            } catch (error) {
                setEstadoClaveApi('invalida'); // Actualizar el estado como 'invalida'
            }
        };

        // Creamos un temporizador para no saturar la API mientras el usuario teclea
        const temporizador = setTimeout(() => {
            comprobarClave();
        }, 1000);

        return () => clearTimeout(temporizador);
    }, [claveApi]);
    // Dependencia del efecto (este código ejecuta cuando cambia estos datos)

    // Guardar las configuraciones del lector de forma local
    useEffect(() => {
        localStorage.setItem('LexisLumen_textSize', tamanoTexto.toString());
        localStorage.setItem('LexisLumen_fontFamily', fuenteTexto);
        localStorage.setItem('LexisLumen_theme', temaActual);
    }, [tamanoTexto, fuenteTexto, temaActual]);
    // Dependencia del efecto (este código ejecuta cuando cambia estos datos)

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                              Funciones de manejo de eventos
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // La función para guardar la clave de API introducida por el usuario
    const guardarClaveApi = (nuevaClave) => {
        setClaveApi(nuevaClave);

        // Guarda la clave de API en local, para que no se pierda cuando cerramos la pestaña
        localStorage.setItem('LexisLumen_apiKey', nuevaClave);
    };

    // La función para guardar el progreso de lectura del libro
    const manejarActualizarProgreso = (capitulo, desplazamiento, paginaCapitulo, porcentaje) => {
        setProgresoLectura(estadoAnterior => {

            // Hacemos una copia de los datos de progreso, y actualizamos los datos del libro actual
            const nuevoEstado = {
                ...estadoAnterior,
                [libroActual.id]: { capitulo, desplazamiento, paginaCapitulo, porcentaje }
            };

            // Guarda el progreso de lectura en local, para que no se pierda cuando cerramos la pestaña
            localStorage.setItem('LexisLumen_progress', JSON.stringify(nuevoEstado));
            return nuevoEstado;
        });
    };

    // Cuando hacemos clic a un libro, guarda el libro como libroActual y cambia la vista al lector
    const manejarSeleccionLibro = (libro) => {
        // Si entramos a un libro diferente, cerramos el panel (pero YA NO borramos las marcas)
        if (libroActual.id !== libro.id) {
            setDatosPalabraSeleccionada(null);
            setPanelLateralAbierto(false);
        }

        setLibroActual(libro);
        setVistaActual('reader');
    };

    // La función para traducir el texto
    const traducirTexto = async (texto, idiomaTexto, idiomaTraduccion) => {

        // Comprobamos si la clave de API introducida es válida
        if (estadoClaveApi === 'valida') {

            // Si es valida, traducimos el texto usando DeepL
            try {
                const parametros = new URLSearchParams(); // Construimos el cuerpo de petición

                // Tenemos que especificar la variante regional para el inglés
                let idiomaDestinoDeepl = idiomaTraduccion.toUpperCase();
                if (idiomaDestinoDeepl === 'EN') idiomaDestinoDeepl = 'EN-US';

                // Añadimos los parámetros (texto original, idioma del texto e idioma de traducción) al objeto
                parametros.append('text', texto);
                parametros.append('source_lang', idiomaTexto.toUpperCase());
                parametros.append('target_lang', idiomaDestinoDeepl);

                // console.log(parametros);

                // Las claves de cuentas gratuitas terminan en ":fx"
                const urlPuente = claveApi.endsWith(':fx')
                    ? '/deepl-free/translate'
                    : '/deepl-pro/translate';

                // Enviamos el objeto con el texto a traducir usando POST
                const respuestaDeepL = await fetch(urlPuente, {
                    method: 'POST',
                    headers: {
                        'Authorization': `DeepL-Auth-Key ${claveApi}`,
                        'Content-Type': 'application/x-www-form-urlencoded'
                    },
                    body: parametros
                });

                if (respuestaDeepL.ok) {
                    // Si todo funciona correctamente, convertimos la respuesta a JSON
                    const datosDeepL = await respuestaDeepL.json();
                    return datosDeepL.translations[0].text; // Extrae el texto traducido
                }
            } catch (error) {
                console.error("Error connecting to DeepL:", error);
            }
        }

        // Si no hay clave o la clave es inválida, usamos MyMemory para traducir el texto
        try {
            // Definimos el URL poniendo directamente los parámetros 
            // (texto original, idioma del texto e idioma de traducción)
            const urlMyMemory = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=${idiomaTexto}|${idiomaTraduccion}`;

            // Enviamos la petición
            const respuesta = await fetch(urlMyMemory);

            if (respuesta.ok) {
                // Si todo funciona correctamente, convertimos la respuesta a JSON
                const datos = await respuesta.json();
                return datos.responseData.translatedText; // Extrae el texto traducido
            }

        } catch (error) {
            console.error("Error connecting to MyMemory:", error);
            return `[Translation error]`;
        }
    };

    // La función para obtener la definición de la palabra
    const obtenerDefinicion = async (palabra, idioma) => {
        try {
            // Definimos el URL poniendo directamente los parámetros
            // (texto original y el idioma del texto)
            const urlDiccionario = `https://freedictionaryapi.com/api/v1/entries/${idioma}/${encodeURIComponent(palabra)}`

            // Enviamos la petición
            const respuesta = await fetch(urlDiccionario);

            if (respuesta.ok) {
                // Si todo funciona correctamente, convertimos la respuesta a JSON
                const datos = await respuesta.json();
                // Extraer la primera definición del objeto
                const primeraDefinicion = datos.entries[0].senses[0].definition;

                return primeraDefinicion;
            }

        } catch (error) {
            console.error("Error fetching definition:", error);
            return null;
        }
    };

    // Abrir el panel lateral y mostrar la información de la palabra seleccionada
    const abrirContexto = (palabra, traduccion, definicion) => {
        // Actualiza el estado datosPalabraSeleccionada, guardando la palabra, la traducción y la definición
        setDatosPalabraSeleccionada({ palabra: palabra, traduccion: traduccion, definicion: definicion });
        setPanelLateralAbierto(true); // Actualiza el estado panelLateralAbierto a true
    };

    // Lógica cuando el usuario hace clic izquierdo a una palabra del reader
    const manejarClicPalabra = async (palabra, id) => {

        const idLibro = libroActual.id;
        const marcasActuales = palabrasMarcadasPorLibro[idLibro] || {}; // Extraemos solo las marcas del libro actual

        // Si la palabra ya está marcada previamente, se abre el panel lateral con la información correspondiente
        if (marcasActuales[id]) {
            const textoAMostrar = marcasActuales[id].fraseCompleta || marcasActuales[id].palabraOriginal;

            // Comprobar si la "palabra" forman una frase
            const esFrase = textoAMostrar.trim().includes(' ');

            // Solo obtenemos la definición cuando es una palabra suelta, si es una frase no mostramos la definición
            let definicion = null;
            if (!esFrase) {
                definicion = await obtenerDefinicion(palabra, idiomaAprendizaje);
            }

            abrirContexto(textoAMostrar, marcasActuales[id].traduccion, definicion);
            return;
        }

        // El id tiene un formato de "capitulo-indice", lo separamos y convertimos el string a número
        // ej. en capítulo 1, los índices pueden ser: "1-11", "1-32", "1-49"
        const [cadenaCapitulo, cadenaIndice] = id.split('-');
        const capitulo = parseInt(cadenaCapitulo);
        const indice = parseInt(cadenaIndice);

        // Buscar las palabras de la izquierda o la derecha, mirar si la palabra ya estaba marcada
        // Este proceso se detiene cuando no encuentra más palabras marcadas hacia una dirección
        let indiceIzquierdo = indice - 1; // Índice - 1 es la palabra de la izquierda
        while (marcasActuales[`${capitulo}-${indiceIzquierdo}`]) { indiceIzquierdo--; }
        indiceIzquierdo++; // Sumamos 1 para volver al índice actual

        let indiceDerecho = indice + 1; // Índice + 1 es la palabra de la derecha
        while (marcasActuales[`${capitulo}-${indiceDerecho}`]) { indiceDerecho++; }
        indiceDerecho--; // Restamos 1 para volver al índice actual

        // Configuramos la frase a reconstruir
        let frase = "";
        const idGrupoVirtual = `${capitulo}-${indiceIzquierdo}`; // Id representativo del grupo
        const indiceCentro = Math.floor((indiceIzquierdo + indiceDerecho) / 2); // Calcula cuál es la palabra del medio

        // Bucle de leer la frase marcada (de izquierda a derecha)
        for (let i = indiceIzquierdo; i <= indiceDerecho; i++) {

            // Busca la palabra actual marcada y lo añade en la variable frase
            const idActual = `${capitulo}-${i}`;
            const nodoPalabra = document.getElementById(`word_identificador_${idActual}`);
            frase += nodoPalabra ? nodoPalabra.textContent : palabra;

            // Busca el separador entre las palabras (ej. espacio, puntuación, etc.) y lo añade en la variable frase
            if (i < indiceDerecho) {
                const nodoSeparador = document.getElementById(`reader_separador_${idActual}`);
                frase += nodoSeparador ? nodoSeparador.textContent : " ";
            }
        }

        // Actualizamos palabrasMarcadasPorLibro usando la función set asociado
        setPalabrasMarcadasPorLibro(estadoAnterior => {
            const marcasAnterioresLibro = estadoAnterior[idLibro] || {};
            // Hacemos una copia de los datos de palabras marcadas de este libro
            const nuevoEstadoLibro = { ...marcasAnterioresLibro };

            // Bucle de leer la frase marcada (de izquierda a derecha)
            for (let i = indiceIzquierdo; i <= indiceDerecho; i++) {
                const idActual = `${capitulo}-${i}`;

                // Reescribimos la información de cada palabra a nuestra variable de copia (nuevoEstadoLibro)
                nuevoEstadoLibro[idActual] = {
                    palabraOriginal: i === indice ? palabra : marcasAnterioresLibro[idActual]?.palabraOriginal, // La palabra actual marcada
                    fraseCompleta: frase, // La frase completa marcada
                    traduccion: null, // La traducción de la palabra marcada
                    idGrupo: idGrupoVirtual, // El índice de la frase (como un grupo de palabras)
                    esCentro: i === indiceCentro // El booleano para verificar si el índice es el centro de la frase
                };
            }

            // Las palabras que el usuario ha marcado
            // Estructura: { "idLibro": { "capitulo-indice": { palabraOriginal, fraseCompleta, traduccion, idGrupo, esCentro } } }
            const nuevoEstadoGeneral = {
                ...estadoAnterior, [idLibro]: nuevoEstadoLibro
            };

            // Guarda las palabras marcadas en local, para que no se pierda cuando cerramos la pestaña
            localStorage.setItem('LexisLumen_markedWords', JSON.stringify(nuevoEstadoGeneral));

            return nuevoEstadoGeneral;
        });

        try {
            // Pedir la traducción de la frase
            const traduccionApi = await traducirTexto(frase, idiomaAprendizaje, idiomaUsuario);

            // Una vez que tenemos la traducción, actualizamos de nuevo las marcas del libro
            setPalabrasMarcadasPorLibro(estadoAnterior => {
                const marcasAnterioresLibro = estadoAnterior[idLibro] || {};
                const nuevoEstadoLibro = { ...marcasAnterioresLibro }; // Hacemos una copia, igual que antes

                // Comprobamos que todavía existe el idGrupo (si el usuario ya ha borrado la marca, no hace nada)
                if (nuevoEstadoLibro[idGrupoVirtual]) {

                    // Bucle de leer la frase marcada (de izquierda a derecha)
                    for (let i = indiceIzquierdo; i <= indiceDerecho; i++) {
                        const idActual = `${capitulo}-${i}`;

                        // Asignamos la traducción a la palabra
                        if (nuevoEstadoLibro[idActual]) {
                            nuevoEstadoLibro[idActual].traduccion = traduccionApi;
                        }
                    }
                }

                const nuevoEstadoGeneral = {
                    ...estadoAnterior,
                    [idLibro]: nuevoEstadoLibro
                };

                // Guarda las palabras marcadas en local, para que no se pierda cuando cerramos la pestaña
                localStorage.setItem('LexisLumen_markedWords', JSON.stringify(nuevoEstadoGeneral));

                return nuevoEstadoGeneral;
            });

        } catch (error) {
            console.error("Error de traducción", error);
        }
    };

    // Lógica cuando el usuario hace clic derecho a una palabra del reader
    const manejarEliminarPalabra = (id) => {
        const idLibro = libroActual.id;

        // Actualizamos palabrasMarcadasPorLibro usando la función set asociado
        setPalabrasMarcadasPorLibro(estadoAnterior => {
            const marcasAnterioresLibro = estadoAnterior[idLibro] || {};
            const nuevoEstadoLibro = { ...marcasAnterioresLibro }; // Hacemos una copia de las marcas del libro actual

            // Busca qué grupo pertenece la palabra que queremos desmarcar
            // Si no tiene grupo, usa su propio id por defecto
            const idGrupoObjetivo = nuevoEstadoLibro[id]?.idGrupo || id;

            // Usamos Object.keys para sacar una lista de palabras y iniciamos un bucle para revisar cada una
            Object.keys(nuevoEstadoLibro).forEach(clave => {
                // Buscar la palabra que queremos desmarcar dentro de la lista de palabras marcadas
                if (nuevoEstadoLibro[clave].idGrupo === idGrupoObjetivo || clave === id) {
                    delete nuevoEstadoLibro[clave]; // Cuando se encuentra, la borramos
                }
            });

            const nuevoEstadoGeneral = {
                ...estadoAnterior, [idLibro]: nuevoEstadoLibro
            };

            // Guarda las palabras marcadas en local, para que no se pierda cuando cerramos la pestaña
            localStorage.setItem('LexisLumen_markedWords', JSON.stringify(nuevoEstadoGeneral));

            return nuevoEstadoGeneral;
        });
    };

    // Función para leer la palabra
    const reproducirPronunciacion = (texto, idioma) => {
        // Si el navegador del usuario no tiene el lector de voz, se detiene la función
        if (!window.speechSynthesis) return;

        // Con el texto y el idioma, el navegador lee  la palabra en voz alta
        const pronunciacion = new SpeechSynthesisUtterance(texto);
        pronunciacion.lang = idioma;
        window.speechSynthesis.speak(pronunciacion);
    };

    // Añadir un elemento al glosario
    const anadirAGlosario = () => {

        // Comprobamos si la palabra ya existe en el glosario
        const palabraYaExiste = glosario.some(
            elemento => elemento.original.toLowerCase() === datosPalabraSeleccionada.palabra.toLowerCase()
                && elemento.idiomaOrigen === idiomaAprendizaje
                && elemento.idiomaDestino === idiomaUsuario
        );

        if (palabraYaExiste) {
            // Si la palabra que queremos guardar ya existe en el glosario, evitamos duplicados

            //console.log(111);
            return;
        }

        // Cremos un objeto con todos los datos de la palabra
        const nuevoElemento = {
            id: Date.now(), // El id es la fecha y hora exacta en milisegundos, para que nunca se repite
            original: datosPalabraSeleccionada.palabra,
            traducido: datosPalabraSeleccionada.traduccion,
            idiomaOrigen: idiomaAprendizaje,
            idiomaDestino: idiomaUsuario,
            contexto: libroActual?.metadatos?.titulo || 'Unknown Source' // De qué libro se saca la palabra
        };

        // Guardamos esa palabra al principio de la lista del glosario (muestra las más recientes)
        const glosarioActualizado = [nuevoElemento, ...glosario];
        setGlosario(glosarioActualizado);

        // Guarda la lista del glosario al local, para que no se pierda cuando cerramos la pestaña
        localStorage.setItem('LexisLumen_glossary', JSON.stringify(glosarioActualizado));
    };

    // Eliminar un elemento del glosario por id
    const eliminarDeGlosario = (id) => {

        // Creamos una lista con todas las palabras del glosario excepto la palabra que queremos eliminar
        const glosarioActualizado = glosario.filter(elemento => elemento.id !== id);
        setGlosario(glosarioActualizado);

        // Guarda la lista del glosario al local, para que no se pierda cuando cerramos la pestaña
        localStorage.setItem('LexisLumen_glossary', JSON.stringify(glosarioActualizado));
    };

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                            Representación de la interfaz
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // Solo muestra los libros con idiomas que queremos aprender
    const librosFiltrados = libros.filter(libro => libro.idioma === idiomaAprendizaje);

    // Representación HTML
    return (
        <div className="app_contenedor">
            {/* El header no aparece en la vista del reader */}
            {vistaActual !== 'reader' && (
                <Header
                    idiomaUsuario={idiomaUsuario} setIdiomaUsuario={setIdiomaUsuario}
                    idiomaAprendizaje={idiomaAprendizaje} setIdiomaAprendizaje={setIdiomaAprendizaje}
                    vista={vistaActual} setVista={setVistaActual}
                />
            )}

            <div className="app_areaContenidoPrincipal">
                {/* Vista de la biblioteca, con los libros filtrados por idioma */}
                {vistaActual === 'library' && (
                    <Library
                        libros={librosFiltrados}
                        estaCargando={estaCargandoLibros}
                        alSeleccionarLibro={manejarSeleccionLibro}
                        progresoLectura={progresoLectura}
                    />
                )}

                {/* Vista del glosario, muestra la lista de palabras guardadas */}
                {vistaActual === 'glossary' && (
                    <Glossary
                        glosario={glosario}
                        alVolver={() => setVistaActual('library')}
                        alEliminar={eliminarDeGlosario}
                        reproducirPronunciacion={reproducirPronunciacion}
                    />
                )}

                {/* Vista del lector, muestra el lector y el panel lateral */}
                {vistaActual === 'reader' && (
                    <div className={`app_envoltorioPrincipal ${temaActual}`} style={{ backgroundColor: 'var(--fondoAplicacion)' }}>
                        <main className="app_desplazamientoLector">
                            <Reader
                                datosLibro={libroActual}
                                tamanoTexto={tamanoTexto}
                                fuenteTexto={fuenteTexto}
                                palabrasMarcadas={palabrasMarcadasPorLibro[libroActual.id] || {}}
                                manejarClicPalabra={manejarClicPalabra}
                                manejarEliminarPalabra={manejarEliminarPalabra}
                                panelLateralAbierto={panelLateralAbierto}
                                alternarPanelLateral={() => setPanelLateralAbierto(!panelLateralAbierto)}
                                alVolverBiblioteca={() => setVistaActual('library')}
                                progresoLectura={progresoLectura[libroActual.id]}
                                actualizarProgreso={manejarActualizarProgreso}
                            />
                        </main>

                        <Sidebar
                            estaAbierto={panelLateralAbierto}
                            alCerrar={() => setPanelLateralAbierto(false)}
                            datosPalabraSeleccionada={datosPalabraSeleccionada}
                            setDatosPalabraSeleccionada={setDatosPalabraSeleccionada}
                            idiomaAprendizaje={idiomaAprendizaje}
                            idiomaUsuario={idiomaUsuario}
                            tema={temaActual} setTema={setTemaActual}
                            tamanoTexto={tamanoTexto} setTamanoTexto={setTamanoTexto}
                            fuenteTexto={fuenteTexto} setFuenteTexto={setFuenteTexto}
                            reproducirPronunciacion={reproducirPronunciacion}
                            anadirAGlosario={anadirAGlosario}
                            claveApi={claveApi}
                            guardarClaveApi={guardarClaveApi}
                            estadoClaveApi={estadoClaveApi}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}

export default App;