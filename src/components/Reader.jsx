import { useState, useEffect, useRef } from 'react';
import { obtenerContenidoCapitulo } from '../assets/epubParser';
import parse from 'html-react-parser';

import Word from './Word';

import { ChevronLeft, ChevronRight, Settings, ArrowLeft } from 'lucide-react';
import '../assets/Reader.css'

////////////////////////////////////////////////////////////////////////////////////////////////
//                     Definición de constantes y componentes auxiliares
////////////////////////////////////////////////////////////////////////////////////////////////

// Definimos qué letras forman palabras y qué letras son signos

// Ej. ["¡", "Hola", ",", "mundo", "!"]
const REGEX_SEPARAR_PALABRA = /([a-zA-Z0-9À-ÿœŒæÆçÇ]+(?:-[a-zA-Z0-9À-ÿœŒæÆçÇ]+)*)/;
// Ej. ["Hola", "mundo"]
const REGEX_COINCIDIR_PALABRA = /[a-zA-Z0-9À-ÿœŒæÆçÇ]+(?:-[a-zA-Z0-9À-ÿœŒæÆçÇ]+)*/g;

// La función para analizar la etiqueta HTML que han quedado abiertas (ej. <p>, <h1>, <b>, etc.)
const obtenerEtiquetasAbiertas = (tokens, limiteIndice) => {
    const pilaEtiquetas = [];

    // El bucle que empieza desde el principio del capítulo hasta la primera palabra de la página actual
    for (let i = 0; i < limiteIndice; i++) {

        const token = tokens[i];

        // El filtro para encontrar etiquetas HTML
        if (token.startsWith('<') && token.endsWith('>')) {
            const esCierre = token.startsWith('</');
            const esAutoCierre = token.endsWith('/>') || /<(br|hr|img|input|meta|link|col|base|area)[^>]*>/i.test(token);

            // Si no es una etiqueta de cierre y no es de autocierre, es una etiqueta de apertura
            if (!esCierre && !esAutoCierre) {
                pilaEtiquetas.push(token);

                // En el caso de que sí es una etiqueta de cierre
            } else if (esCierre) {
                // Guardamos la etiqueta sin incluir <> (ej. "<p>" extrae la letra "p")
                const coincidencia = token.match(/<\/([a-zA-Z0-9]+)>/);

                if (coincidencia) {
                    const nombreEtiqueta = coincidencia[1].toLowerCase();

                    // El bucle para buscar las etiquetas guardadas, desde más reciente hasta lo más antiguo
                    for (let j = pilaEtiquetas.length - 1; j >= 0; j--) {
                        // Guardamos la etiqueta sin incluir <> (ej. "<p>" extrae la letra "p")
                        const coincidenciaApertura = pilaEtiquetas[j].match(/<([a-zA-Z0-9]+)/);

                        // Comprobar si la etiqueta encontrado es igual que la etiqueta de cierre
                        if (coincidenciaApertura && coincidenciaApertura[1].toLowerCase() === nombreEtiqueta) {
                            pilaEtiquetas.splice(j, 1); // Si coincide, borramos de la lista porque ya está cerrado
                            break;
                        }
                    }
                }
            }
        }
    }

    // La función devuelve una lista de etiquetas que están abiertas, pero nunca se llegaron a cerrar
    return pilaEtiquetas;
};

// El espacio entre las palabras marcadas, debe comportarse como una parte de la frase
const SeparadorConectado = ({
    parte, // El texto real, que es un espacio en blanco (" ")
    id,
    idGrupo,
    idPalabraPrevia,
    estaConectado,
    alHacerClicPalabra,
    alHacerClicDerechoPalabra
}) => {
    // El temporizador que usamos para conservar un cierto tiempo el tooltip cuando el ratón se salga
    // Porque puede ser que el ratón está yendo hacia la siguiente palabra
    const refTiempoEsperaRaton = useRef(null);

    // Cuando el ratón sale del espacio
    const manejarSalidaRaton = () => {
        if (!estaConectado) return; // Si no es un espacio de una frase marcada, no hace nada

        // Espera 150 ms, cambiar el booleano isHovered a false, para que se cierre el tooltip
        refTiempoEsperaRaton.current = setTimeout(() => {
            window.dispatchEvent(new CustomEvent('word-group-hover', { detail: { groupId: idGrupo, isHovered: false } }));
        }, 150);
    };

    // Cuando el ratón entra al espacio
    const manejarEntradaRaton = () => {
        if (!estaConectado) return; // Si no es un espacio de una frase marcada, no hace nada

        // Detener el evento de salida del ratón, sin cambiar el valor de isHovered
        if (refTiempoEsperaRaton.current) clearTimeout(refTiempoEsperaRaton.current);

        // Envía un mensaje de cancelar la salida del ratón
        window.dispatchEvent(new CustomEvent('word-group-cancel-leave', { detail: { groupId: idGrupo } }));
        // Envía otro mensaje de hover (el ratón está por encima de la frase)
        window.dispatchEvent(new CustomEvent('word-group-hover', { detail: { groupId: idGrupo, isHovered: true } }));
    };

    useEffect(() => {

        // Si el ratón entra en una palabra del mismo grupo, cancelamos el cierre del tooltip
        const manejarCancelarSalida = (e) => {
            if (idGrupo && e.detail.groupId === idGrupo) {
                if (refTiempoEsperaRaton.current) {
                    clearTimeout(refTiempoEsperaRaton.current);
                    refTiempoEsperaRaton.current = null;
                }
            }
            // console.log(111);
        };

        // Escucha todo el tiempo el evento, se quita cuando cambiamos de página
        window.addEventListener('word-group-cancel-leave', manejarCancelarSalida);
        return () => window.removeEventListener('word-group-cancel-leave', manejarCancelarSalida);
    }, [idGrupo]);


    // Representación HTML
    return (
        // La etiqueta <span> interactivo del espacio " "
        <span
            id={id}
            data-group={idGrupo}
            className={estaConectado ? "reader_separadorConectadoActivo reader_separador" : "reader_separador"}
            onMouseEnter={manejarEntradaRaton}
            onMouseLeave={manejarSalidaRaton}
            onClick={() => estaConectado && alHacerClicPalabra(parte, idPalabraPrevia)}
            onContextMenu={(e) => {
                e.preventDefault();
                if (estaConectado) alHacerClicDerechoPalabra(idPalabraPrevia);
            }}
        >
            {parte}
        </span>
    );
};

////////////////////////////////////////////////////////////////////////////////////////////////
//                                 Componente principal
////////////////////////////////////////////////////////////////////////////////////////////////

const Reader = ({
    datosLibro, // Los datos del libro actual
    tamanoTexto, // El tamaño de letras
    fuenteTexto, // El tipo de letras
    palabrasMarcadas, // La lista de palabras marcadas
    manejarClicPalabra,
    manejarEliminarPalabra,
    panelLateralAbierto,
    alternarPanelLateral,
    alVolverBiblioteca,
    progresoLectura, // El progreso guardado de este libro
    actualizarProgreso // La función para informar a la app que hemos avanzado
}) => {

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                          Definición de las variables necesarias
    ////////////////////////////////////////////////////////////////////////////////////////////////

    const [contenidoPaginaActual, setContenidoPaginaActual] = useState(''); // Contenido que cabe en la pantalla
    const [estaCalculando, setEstaCalculando] = useState(true);  // Booleano para identificar si está cargando la página
    const [bufferSiguientePagina, setBufferSiguientePagina] = useState(null); // Buffer que guardar la siguiente página

    // El registro que guarda todas las páginas por las que hemos pasado
    const [historial, setHistorial] = useState([{ capitulo: 0, desplazamiento: 0, paginaCapitulo: 1 }]);
    const [indiceHistorial, setIndiceHistorial] = useState(0); // La posición actual dentro del historial

    // El registro que no causa re-render
    const refHistorial = useRef([{ capitulo: 0, desplazamiento: 0, paginaCapitulo: 1 }]);
    const refIndiceHistorial = useRef(0); // La posición actual dentro del historial (versión ref)

    // La palabra de referencia de cada página, para saber dónde estamos
    const refPalabraAncla = useRef(0);

    const refContenedor = useRef(null); // El contenedor del lector
    const refMedidaOculta = useRef(null); // La caja invisible para calcular cuánto texto cabe en pantalla
    const refContadorPalabras = useRef(0); // Guarda el número de palabras leídas (para crear id únicos)

    const refCapituloActual = useRef(0); // El capítulo actual
    const refTokensCapitulo = useRef([]); // Guarda el capítulo en tokens (ej. ["Hello", " ", "world"])
    const refIdCalculo = useRef(0); // Índice para evitar el caso de cancelación del cálculo
    const refInstanciaLibroAnterior = useRef(null); // Para detectar si el usuario ha cambiado de libro

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                        Funciones Auxiliares y lógicas de medición
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // La función para actualizar el historial de páginas visitadas
    const actualizarHistorial = (nuevoHistorial, nuevoIndice) => {
        // Actualizamos el estado y la referencia interna de Historial e IndiceHistorial
        setHistorial(nuevoHistorial);
        refHistorial.current = nuevoHistorial;
        setIndiceHistorial(nuevoIndice);
        refIndiceHistorial.current = nuevoIndice;
    };

    // Busca el capítulo actual y extrae todo su texto en HTML
    const obtenerTokensPorCapitulo = async (indiceCapitulo) => {
        try {
            const capituloObj = datosLibro.capitulos[indiceCapitulo]; // Accede al capítulo
            const html = await obtenerContenidoCapitulo(datosLibro.instancia, capituloObj); // Cargar el HTML del capítulo
            // console.log(indiceCapitulo);

            // Limpiar los elementos HTML que pueden romperse el diseño del lector
            let htmlSeguro = html
                .replace(/<table/gi, '<div')
                .replace(/<\/table>/gi, '</div>')
                .replace(/<tbody/gi, '<div')
                .replace(/<\/tbody>/gi, '</div>')
                .replace(/<thead/gi, '<div')
                .replace(/<\/thead>/gi, '</div>')
                .replace(/<tr[^>]*>/gi, '<div style="display:block;">')
                .replace(/<\/tr>/gi, '</div>')
                .replace(/<td[^>]*>/gi, '<span style="display:inline-block; margin-right: 15px;">')
                .replace(/<\/td>/gi, '</span>')
                .replace(/<th[^>]*>/gi, '<span style="display:inline-block; font-weight:bold; margin-right: 15px;">')
                .replace(/<\/th>/gi, '</span>')
                .replace(/<\/a>\s*(?=<a\b)/gi, '</a><br>')
                .replace(/<a\b([^>]*)>/gi, (coincidencia) => coincidencia.replace(/\bhref\s*=\s*(['"]).*?\1/gi, ''))
                .replace(/<(img|image)[^>]*>/gi, '')
                .replace(/<svg[^>]*>[\s\S]*?<\/svg>/gi, '');

            // Cortamos el texto gigante en tokens pequeños
            let tokens = htmlSeguro.match(/<[^>]+>|\s+|[^<>\s]+/g) || [];
            
            // console.log(tokens);

            return tokens;

        } catch (error) {
            console.log("Error calculating tokens:", error);
            return [];
        }
    };

    // La función para calcular cuántos textos caben en la pantalla
    const medirPagina = (tokens, desplazamientoInicial) => {
        const divMedida = refMedidaOculta.current; // Bloque invisible solo para hacer calculos
        const divContenedor = refContenedor.current; // Bloque del contenido que se ve en la pantalla

        // Si la pantalla aún no está cargado, se detiene y devuelve vacío
        if (!divMedida || !divContenedor || divContenedor.clientHeight === 0) {
            return { contenido: '', siguienteDesplazamiento: desplazamientoInicial, esFinCapitulo: false };
        }

        // Calcular la altura máxima de la pantalla
        const alturaMaximaSegura = divContenedor.clientHeight;

        // Obtenemos las etiquetas HTML que estaban abiertas en la página anterior
        const etiquetasAperturaArr = obtenerEtiquetasAbiertas(tokens, desplazamientoInicial);
        const prefijoEtiquetas = etiquetasAperturaArr.join('');

        // La caja invisible para hacer medidas debe tener la misma anchura que la pantalla real
        divMedida.style.width = `${divContenedor.clientWidth}px`;
        divMedida.innerHTML = '';

        let bajo = desplazamientoInicial; // El mínimo, desde la palabra actual
        let alto = tokens.length - 1; // El máximo, la útlima palabra de todo el capítulo
        let ultimoIndiceAjustado = desplazamientoInicial; // El máximo de tokens que caben en la página

        // Comprobar si ya estamos al final del capítulo
        if (desplazamientoInicial >= tokens.length) {
            return { contenido: '', siguienteDesplazamiento: tokens.length, esFinCapitulo: true };
        }

        // Poner todos los contenidos a la caja de medición
        const probarTodoContenido = prefijoEtiquetas + tokens.slice(desplazamientoInicial).join('');
        divMedida.innerHTML = probarTodoContenido;

        // Comprobamos si el texto cabe en la pantalla
        if (divMedida.scrollHeight <= alturaMaximaSegura) {

            // Cerrar las etiquetas usando .map para añadir la barra "/" a las etiquetas
            // El reverse es para controlar el orden del cierre 
            // Ej. Si tenemos ["<div>"", "<p>"], debemos cerrar primero el <p> y luego el <div>
            const etiquetasCierreArr = obtenerEtiquetasAbiertas(tokens, tokens.length)
                .reverse()
                .map(etiqueta => {
                    const coincidencia = etiqueta.match(/<([a-zA-Z0-9]+)/);
                    return coincidencia ? `</${coincidencia[1]}>` : '';
                });

            // El contenido final con las etiquetas cerradas
            const contenidoFinal = probarTodoContenido + etiquetasCierreArr.join('');

            return { contenido: contenidoFinal, siguienteDesplazamiento: tokens.length, esFinCapitulo: true };
        }
        divMedida.innerHTML = ''; // Vaciar la caja de medición para hacer otros cálculos

        // Empezamos a probar y calcular cuántos textos caben en la pantalla
        while (bajo <= alto) {
            // El algoritmo que empleamos es "Binary Search"

            // Calcula el punto medio (ej. si tenemos 1000 tokens, probamos primero con la mitad, 500 tokens)
            let medio = Math.floor((bajo + alto) / 2);

            // Poner todos los contenidos a la caja de medición
            const contenidoPrueba = prefijoEtiquetas + tokens.slice(desplazamientoInicial, medio + 1).join('');
            divMedida.innerHTML = contenidoPrueba;

            // Comprobamos si se pasa del tamaño
            if (divMedida.scrollHeight > alturaMaximaSegura) {
                // Si no cabe, disminuimos el rango (ej. si 500 tokens no cabe, el rango es 0-499 tokens)
                alto = medio - 1;
            } else {
                // Si cabe, guardamos este valor como mejor record hasta ahora
                ultimoIndiceAjustado = medio;
                bajo = medio + 1; // Aumentamos el rango (ej. si 500 tokens cabe, el rango es 501-999 tokens)
            }

            // Sigue así repitiendo varias veces 
            // Hasta que consigue un número exacto de tokens que caben en la pantalla
        }

        // Juntamos todas las tokens con el número de tokens calculadas
        let contenidoPagina = prefijoEtiquetas + tokens.slice(desplazamientoInicial, ultimoIndiceAjustado + 1).join('');
        // Actualizamos el valor de desplazamiento (la siguiente página empezará con esta palabra)
        const sgtDesplazamiento = ultimoIndiceAjustado + 1;

        // Una vez calculada el contenido de la página, cerramos las etiquetas que se han quedado abiertas
        const etiquetasCierreArr = obtenerEtiquetasAbiertas(tokens, sgtDesplazamiento)
            .reverse()
            .map(etiqueta => {
                const coincidencia = etiqueta.match(/<([a-zA-Z0-9]+)/);
                return coincidencia ? `</${coincidencia[1]}>` : '';
            });
        contenidoPagina += etiquetasCierreArr.join('');

        // Devuelve el contenido calculado, el desplazamiento actualizado y el booleano esFinCapitulo
        return { contenido: contenidoPagina, siguienteDesplazamiento: sgtDesplazamiento, esFinCapitulo: sgtDesplazamiento >= tokens.length };
    };

    // Calcular la siguiente página en segundo plano
    const calcularBuffer = async (indiceCapitulo, siguienteDesplazamiento, esFinCapitulo, palabras, pagCapituloActual, idCalculo) => {
        try {
            // Si no es el fin de capítulo, calculamos la siguiente página
            if (!esFinCapitulo) {
                // Llamamos a la función medirPagina, pero empezando desde donde nos quedamos
                const paginaBuffer = medirPagina(palabras, siguienteDesplazamiento);

                // Comprobación de id, por si el usuario cambia de página rápidamente, se cancela el cálculo viejo
                if (idCalculo !== refIdCalculo.current) return;

                // Actualizamos el buffer que guardar los datos de la siguiente página
                setBufferSiguientePagina({
                    capitulo: indiceCapitulo, desplazamiento: siguienteDesplazamiento, paginaCapitulo: pagCapituloActual + 1,
                    contenido: paginaBuffer.contenido, siguienteDesplazamiento: paginaBuffer.siguienteDesplazamiento,
                    esFinCapitulo: paginaBuffer.esFinCapitulo, tokens: palabras
                });

            } else if (indiceCapitulo < datosLibro.capitulos.length - 1) {
                // En caso contrario, si estamos en el fin del capítulo, debemos ir al siguiente capítulo
                const indiceSiguienteCapitulo = indiceCapitulo + 1;
                // Obtenemos los tokens del siguiente capítulo
                const tokensSiguientes = await obtenerTokensPorCapitulo(indiceSiguienteCapitulo);

                // Llamamos a la función medirPagina, pero empezando desde donde nos quedamos
                const paginaBuffer = medirPagina(tokensSiguientes, 0);
                // Comprobación de id, por si el usuario cambia de página rápidamente, se cancela el cálculo viejo
                if (idCalculo !== refIdCalculo.current) return;

                // Actualizamos el buffer que guardar los datos de la siguiente página
                setBufferSiguientePagina({
                    capitulo: indiceSiguienteCapitulo, desplazamiento: 0, paginaCapitulo: 1,
                    contenido: paginaBuffer.contenido, siguienteDesplazamiento: paginaBuffer.siguienteDesplazamiento,
                    esFinCapitulo: paginaBuffer.esFinCapitulo, tokens: tokensSiguientes
                });

            } else {
                // Si ya es el fin del libro, limpiamos el buffer porque ya no queda más páginas
                if (idCalculo === refIdCalculo.current) setBufferSiguientePagina(null);
            }

        } catch (error) {
            console.error("Error calculating buffer:", error);
        }
    };

    // La función para cargar el contenido de la página (se usa cada vez que cambiamos la página)
    // Ejemplo del input: { capitulo: 3, desplazamiento: 1000, paginaCapitulo: 5 }
    const cargarEstadoRuta = async (objetoRuta) => {
        const idCalculo = ++refIdCalculo.current; // El id único para cancelar el cálculo
        setEstaCalculando(true); // Actualizar el estado de estaCalculando (muestra "Loading..." en la pantalla)

        try {
            let tokens = refTokensCapitulo.current; // Obtener los tokens actuales

            // Comprobar si tenemos que cargar los tokens del nuevo capítulo
            if (refCapituloActual.current !== objetoRuta.capitulo || tokens.length === 0) {
                // Si no hemos decargado el contenido de este capítulo, lo descargamos
                tokens = await obtenerTokensPorCapitulo(objetoRuta.capitulo);
                // Comprobación de id, por si el usuario cambia de página rápidamente, se cancela el cálculo viejo
                if (idCalculo !== refIdCalculo.current) return;

                // Guardamos y actualizamos los tokens y el capítulo actual
                refTokensCapitulo.current = tokens;
                refCapituloActual.current = objetoRuta.capitulo;
            }

            // Llamamos a la función medirPagina, para calcular cuántas palabras caben en la pantalla
            const pagina = medirPagina(tokens, objetoRuta.desplazamiento);
            // Comprobación de id, por si el usuario cambia de página rápidamente, se cancela el cálculo viejo
            if (idCalculo !== refIdCalculo.current) return;

            // Actualizar el contenido de la página (mostrar el texto por la pantalla)
            setContenidoPaginaActual(pagina.contenido);
            // Cambiar el estado de estaCalculando a false, quitando el mensaje de "Loading..."
            setEstaCalculando(false);
            // Ir calculando el contenido de la siguiente página
            calcularBuffer(
                objetoRuta.capitulo,
                pagina.siguienteDesplazamiento,
                pagina.esFinCapitulo,
                tokens,
                objetoRuta.paginaCapitulo,
                idCalculo);

        } catch (error) {
            console.error("Error loading page:", error);
            setEstaCalculando(false);
        }
    };

    // La función para recalcular la paginación cuando el usuario cambia algunas variables
    const recalcularPaginacion = async () => {
        const idCalculo = ++refIdCalculo.current; // El id único para cancelar el cálculo
        setEstaCalculando(true); // Actualizar el estado de estaCalculando (muestra "Loading..." en la pantalla)

        try {
            // Verificar en qué capítulo y qué tokens estamos actualmente
            const rutaActivaActual = refHistorial.current[refIndiceHistorial.current];
            const offsetObjetivo = refPalabraAncla.current;
            const capituloObjetivo = rutaActivaActual.capitulo;

            // console.log(offsetObjetivo);

            let tokens = refTokensCapitulo.current; // Obtener los tokens actuales

            // Comprobar si tenemos que cargar los tokens del nuevo capítulo
            if (refCapituloActual.current !== capituloObjetivo || tokens.length === 0) {
                // console.log("cambio de capítulo");

                // Si no hemos decargado el contenido de este capítulo, lo descargamos
                tokens = await obtenerTokensPorCapitulo(capituloObjetivo);
                // Comprobación de id, por si el usuario cambia de página rápidamente, se cancela el cálculo viejo
                if (idCalculo !== refIdCalculo.current) return;

                // Guardamos y actualizamos los tokens y el capítulo actual
                refTokensCapitulo.current = tokens;
                refCapituloActual.current = capituloObjetivo;
            }

            // los datos de simulación (empezar desde la primera palabra de la primera página del capítulo)
            let offsetActual = 0;
            let numeroPagina = 1;
            let paginasDelCapitulo = [];

            while (true) {
                // Definimos el desplazamiento de la primera palabra de esta página
                paginasDelCapitulo.push({
                    capitulo: capituloObjetivo,
                    desplazamiento: offsetActual,
                    paginaCapitulo: numeroPagina
                });

                // Llamamos a la función medirPagina, para calcular cuántas palabras caben en la pantalla
                const medida = medirPagina(tokens, offsetActual);

                // Si ya es el fin del capítulo, se detiene el bucle
                if (medida.esFinCapitulo) {
                    // console.log("fin");
                    break;
                }

                // Comprobar si la palabra objetivo está en la página actual
                if (medida.siguienteDesplazamiento > offsetObjetivo) {
                    break;
                }

                // Ir actualizando el desplazamiento de la primera palabra de la página siguiente 
                // y el numero de página
                offsetActual = medida.siguienteDesplazamiento;
                numeroPagina++;
            }

            // Comprobación de id, por si el usuario cambia de página rápidamente, se cancela el cálculo viejo
            if (idCalculo !== refIdCalculo.current) return;

            // Actualizamos el historial antiguo
            // Porque hemos cambiado las letras del libro o la resolución de la página
            actualizarHistorial(paginasDelCapitulo, paginasDelCapitulo.length - 1);

            // Tomamos la última página calculada (la página actual) y calculamos con medirPagina
            const rutaFinal = paginasDelCapitulo[paginasDelCapitulo.length - 1];
            const paginaRender = medirPagina(tokens, rutaFinal.desplazamiento);

            // Actualizar el contenido de la página (mostrar el texto por la pantalla)
            setContenidoPaginaActual(paginaRender.contenido);
            // Cambiar el estado de estaCalculando a false, quitando el mensaje de "Loading..."
            setEstaCalculando(false);

            // Ir calculando el contenido de la siguiente página
            calcularBuffer(
                rutaFinal.capitulo,
                paginaRender.siguienteDesplazamiento,
                paginaRender.esFinCapitulo,
                tokens,
                rutaFinal.paginaCapitulo,
                idCalculo);

        } catch (error) {
            console.error("Error calculating page:", error);
            setEstaCalculando(false);
        }
    };

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                                      Efectos de React
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // Hacer recálculos de la paginación
    useEffect(() => {
        // Si el libro aún no se ha descargado o es un libro que está roto, no hace nada
        if (!datosLibro || !datosLibro.instancia || !datosLibro.capitulos || datosLibro.capitulos.length === 0) return;

        let tiempoEsperaRedimension; // El temporizador para controlar la redimensión de la página

        // Si el usuario ha abierto un libro diferente que tenia abierto antes
        if (refInstanciaLibroAnterior.current !== datosLibro.instancia) {

            // Limpiamos la memoria
            refInstanciaLibroAnterior.current = datosLibro.instancia;

            // Leyendo el prop progresoLectura, podemos encontrar dónde habiamos quedado antes
            // Si no existe un progreso, quiere decir que tenemos que empezar desde cero
            const rutaInicial = progresoLectura ? {
                capitulo: progresoLectura.capitulo,
                desplazamiento: progresoLectura.desplazamiento,
                paginaCapitulo: progresoLectura.paginaCapitulo
            } : { capitulo: 0, desplazamiento: 0, paginaCapitulo: 1 };

            // Definimos nuestra palabra de referencia para saber dónde estamos
            refPalabraAncla.current = rutaInicial.desplazamiento;

            // Inicializamos o limpiamos los datos del historial
            refHistorial.current = [rutaInicial];
            refIndiceHistorial.current = 0;
            refTokensCapitulo.current = [];
            refCapituloActual.current = rutaInicial.capitulo;

            recalcularPaginacion(); // Llamamos la función de recalcularPaginación

        } else {
            // En el caso de que el usuario no ha cambiado de libro, pero ha cambiado las letras (tamaño o fuente)
            // Simplemente recalculamos la paginación
            recalcularPaginacion();
        }

        // La función para recalcular la redimensión de la ventana
        const manejarRedimension = () => {

            clearTimeout(tiempoEsperaRedimension); // Cancelar el temporizador existente

            // Esperar cierto tiempo y hacer el recálculo
            // Porque cuando redimensionamos la ventana, repite muchas veces la función innecesariamente
            tiempoEsperaRedimension = setTimeout(() => {
                recalcularPaginacion();
                // console.log("estoy redimensionando");
            }, 300);
        };

        // Detectar los cambios de tamaño de ventana
        window.addEventListener('resize', manejarRedimension);

        // Limpieza del EventListener y el temporizador
        return () => { window.removeEventListener('resize', manejarRedimension); clearTimeout(tiempoEsperaRedimension); };

    }, [datosLibro, tamanoTexto, fuenteTexto]);
    // Dependencia del efecto (este código ejecuta cuando cambia estos datos)

    // Busca en el historial del capítulo
    // Si el historial está vació, usa la ruta por defecto
    const rutaActiva = historial[indiceHistorial] || { capitulo: 0, desplazamiento: 0, paginaCapitulo: 1 };

    // Calcular el progreso de lectura del libro actual
    useEffect(() => {
        // Sacamos el número de capítulos y número de palabras del capítulo
        const totalCapitulos = datosLibro.capitulos.length;
        const totalPalabrasCapitulo = refTokensCapitulo.current.length || 1; // Para evitar dividir entre 0

        // Calculamos dónde hemos llegado en el capítulo actual
        // Ej. si el resultado es 0.5, significa que estamos a la mitad del capítulo
        const progresoDentroDelCapitulo = rutaActiva.desplazamiento / totalPalabrasCapitulo;

        // Calculamos el porcentaje de lectura, sumando el índice del capítulo y el progreso del capítulo actual
        let porcentaje = Math.floor(((rutaActiva.capitulo + progresoDentroDelCapitulo) / totalCapitulos) * 100);

        // El booleano para identificar si estamos en la última página del libro
        const esUltimaPagina = rutaActiva.capitulo === totalCapitulos - 1 && !bufferSiguientePagina;

        // Configuración para mejorar los detalles del porcentaje de progreso
        if (esUltimaPagina) {
            porcentaje = 100; // Si llegamos a la última página, consideramos que hemos leído 100%
        } else if (porcentaje === 0 && (rutaActiva.desplazamiento > 0 || rutaActiva.capitulo > 0)) {
            porcentaje = 1; // Para no mostrar 0% si hemos leído por lo menos la primera página del libro
        }

        // Actualizamos el progreso de lectura
        actualizarProgreso(rutaActiva.capitulo, rutaActiva.desplazamiento, rutaActiva.paginaCapitulo, porcentaje);

    }, [rutaActiva.capitulo, rutaActiva.desplazamiento, rutaActiva.paginaCapitulo, estaCalculando]);
    // Dependencia del efecto (este código ejecuta cuando cambia estos datos)

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                                 Funciones de navegación
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // Volver a la página anterior
    const irAPaginaAnterior = async () => {
        const rutaActivaActual = refHistorial.current[refIndiceHistorial.current]; // Obtener la posición actual

        // Si estamos en la primera página del capítulo
        if (rutaActivaActual.desplazamiento === 0) {
            // Si estamos en el primer capítulo, no podemos retroceder más
            if (rutaActivaActual.capitulo === 0) return;

            setEstaCalculando(true); // Actualizar el estado de estaCalculando (mostrar "Loading...")

            try {
                // Cambiamos al capítulo anterior
                const capituloAnterior = rutaActivaActual.capitulo - 1;

                // Obtenemos los tokens de este capítulo
                const tokensAnteriores = await obtenerTokensPorCapitulo(capituloAnterior);

                // Las variables para registar los datos de la simulación
                // No usamos nuestro estado porque solo es una simulación para hacer medidas
                let offsetActual = 0;
                let numeroPagina = 1;
                let paginasDelCapitulo = [];

                // Para mostrar la última página del capítulo anterior, se debe calcular el capítulo entero
                while (true) {
                    // Actualizamos el registro de la simulación
                    paginasDelCapitulo.push({
                        capitulo: capituloAnterior,
                        desplazamiento: offsetActual,
                        paginaCapitulo: numeroPagina
                    });

                    // Calculamos cuántas palabras caben en la pantalla
                    const medida = medirPagina(tokensAnteriores, offsetActual);

                    // Cuando encontramos el final del capítulo, se detiene la operación
                    if (medida.esFinCapitulo || medida.siguienteDesplazamiento <= offsetActual) {
                        break;
                    }

                    // Avanza a la siguiente página
                    offsetActual = medida.siguienteDesplazamiento;
                    numeroPagina++;

                    // Así sucesivamente hasta calcular todo el capítulo
                }

                // Actualizamos el historial con las páginas calculadas
                // De esta forma, si el usuario sigue retrocediendo, las páginas anteriores ya están precalculadas
                actualizarHistorial(paginasDelCapitulo, paginasDelCapitulo.length - 1);

                // Actualizamos la palabra de referencia
                refPalabraAncla.current = paginasDelCapitulo[paginasDelCapitulo.length - 1].desplazamiento;

                // Mostrar el contenido de la última página del capítulo
                cargarEstadoRuta(paginasDelCapitulo[paginasDelCapitulo.length - 1]);

            } catch (error) {
                console.error("Error loading page:", error);
                setEstaCalculando(false);
            }

        }

        else {
            // Si estamos por la mitad de un capítulo
            if (refIndiceHistorial.current > 0) {
                // Retrocedemos un paso en nuestro historial
                const indiceAnterior = refIndiceHistorial.current - 1;
                actualizarHistorial(refHistorial.current, indiceAnterior);

                // Actualizamos la palabra de referencia
                refPalabraAncla.current = refHistorial.current[indiceAnterior].desplazamiento;

                // Mostrar el contenido de la página anterior
                cargarEstadoRuta(refHistorial.current[indiceAnterior]);
            }
        }
    };

    // Ir a la página siguiente
    const irAPaginaSiguiente = () => {
        // Comprobar si ya está preparada la siguiente página
        if (bufferSiguientePagina) {
            // Extrae la información de la siguiente página, y la guardamos
            const bufferAAplicar = bufferSiguientePagina;
            setBufferSiguientePagina(null); // Limpiar el buffer para almacenar nuevos datos posteriores

            // Creamos el objeto que almacena los datos de dónde estamos (capítulo, desplazamiento y página)
            const nuevaRuta = { capitulo: bufferAAplicar.capitulo, desplazamiento: bufferAAplicar.desplazamiento, paginaCapitulo: bufferAAplicar.paginaCapitulo };

            // Actualizamos la palabra de referencia
            refPalabraAncla.current = nuevaRuta.desplazamiento;

            // Cortamos la lista de historial, desde el principio hasta donde estamos actualmente
            // Ej. Si estamos en página 4 y retrocedemos a página 2, se debe eliminar los datos de la página 3 y 4
            const nuevoHistorial = refHistorial.current.slice(0, refIndiceHistorial.current + 1);
            nuevoHistorial.push(nuevaRuta); // Añadir la ruta de la página siguiente al final del historial

            // Actualizamos el historial
            actualizarHistorial(nuevoHistorial, nuevoHistorial.length - 1);

            // Actualiza el capítulo y la lista de tokens
            refCapituloActual.current = bufferAAplicar.capitulo;
            refTokensCapitulo.current = bufferAAplicar.tokens;

            // Actualizar el contenido de la página (mostrar el texto por la pantalla)
            setContenidoPaginaActual(bufferAAplicar.contenido);

            // Calcular la siguiente página en segundo plano
            calcularBuffer(
                bufferAAplicar.capitulo, bufferAAplicar.siguienteDesplazamiento, bufferAAplicar.esFinCapitulo,
                bufferAAplicar.tokens, bufferAAplicar.paginaCapitulo, ++refIdCalculo.current
            );
        }
    };

    // Saltar de capítulo usando el menú desplegable
    const manejarSeleccionCapitulo = (e) => {
        // console.log(e.target.value);
        const capituloObjetivo = Number(e.target.value); // Extrae el valor numérico del capítulo seleccionado

        // Creamos el objeto que almacena los datos de dónde estamos (primera página del capítulo seleccionado)
        const nuevaRuta = { capitulo: capituloObjetivo, desplazamiento: 0, paginaCapitulo: 1 };

        // Actualizamos la palabra de referencia
        refPalabraAncla.current = nuevaRuta.desplazamiento;

        // Después de saltar el capítulo, reiniciamos el historial de lectura (para evitar problemas lógicos complejos)
        actualizarHistorial([nuevaRuta], 0);
        // Mostrar el contenido de la primera página del capítulo seleccionado
        cargarEstadoRuta(nuevaRuta);
    };

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                            Representación de la interfaz
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // Booleano para identificar si estamos en la primera página del libro (para bloquear el boton "Atrás")
    const esPrimeraPaginaDelLibro = rutaActiva.capitulo === 0 && rutaActiva.desplazamiento === 0;

    // La función para saber en cuál palabra empieza la página
    const obtenerIndicePalabraInicial = () => {
        let conteo = 0;
        // Todos los tokens del capítulo antes de la página actual
        const tokensAContar = refTokensCapitulo.current.slice(0, rutaActiva.desplazamiento);

        // Revisa las palabras con un bucle
        tokensAContar.forEach(token => {
            // Debemos ignorar los códigos HTML
            if (!token.startsWith('<')) {
                // Contar cuantas palabras han pasado antes de la página actual
                const coincidencias = token.match(REGEX_COINCIDIR_PALABRA);
                if (coincidencias) conteo += coincidencias.length;

                // console.log(token);
            }
            else {
                // console.log(token);
            }
        });

        return conteo;
    };

    // Guardar el número de conteo, para saber en cuál palabra empieza la página
    // Ej. Si el número de conteo es 100, el índice de la primera palabra de la página debe ser 101
    refContadorPalabras.current = obtenerIndicePalabraInicial();

    // Objeto con la función para transformar el código HTML en componentes de React
    const opcionesDeAnalisis = {
        // Aplicamos una regla de reemplazamiento al HTML
        replace: (nodoDom) => {
            // Solo afectamos a los textos, no etiquetas
            if (nodoDom.type === 'text' && nodoDom.data) {
                // .trim() elimina espacios en blanco, tabulaciones o saltos de línea
                if (!nodoDom.data.trim()) return nodoDom.data;

                // Dividimos el texto
                // Ej. ["¡", "Hola", ",", "mundo", "!"]
                const partesTexto = nodoDom.data.split(REGEX_SEPARAR_PALABRA);

                return (
                    <>
                        {/* Iniciar un bucle que procesa cada parte */}
                        {partesTexto.map((parte, indiceParte) => {
                            if (!parte) return null;

                            // Si la parte es una palabra (incluye letras)
                            if (/[a-zA-Z0-9À-ÿœŒæÆçÇ]/.test(parte)) {
                                // Crear un id único (estructura: capítulo-indíceDePalabra)
                                // Ej. si estamos en capítulo 3, el id puede ser como "3-100"
                                const idPalabraGlobal = `${rutaActiva.capitulo}-${refContadorPalabras.current}`;
                                // A ver si esta palabra está marcada, obteniendo sus datos
                                const marcaExistente = palabrasMarcadas[idPalabraGlobal];
                                // console.log(marcaExistente);

                                // En lugar de un texto normal, debe mostrar un componente React interactivo <Word>
                                const elementoFinal = (
                                    <Word
                                        key={`${idPalabraGlobal}-${indiceParte}`}
                                        id={`word_identificador_${idPalabraGlobal}`}
                                        indice={idPalabraGlobal}
                                        texto={parte}
                                        estaMarcada={!!marcaExistente}
                                        traduccion={marcaExistente?.traduccion}
                                        datosMarca={marcaExistente}
                                        panelLateralAbierto={panelLateralAbierto}
                                        alHacerClicPalabra={manejarClicPalabra}
                                        alHacerClicDerechoPalabra={manejarEliminarPalabra}
                                    />
                                );

                                // Incrementamos el contador para que el siguiente palabra tenga un id correcto
                                refContadorPalabras.current++;

                                return elementoFinal;

                                // Si la parte es un signo o espacio (no incluye letras)
                            } else {
                                // Como no es una palabra, miramos cuál es el id de las palabras vecinas
                                const idPalabraPrevia = `${rutaActiva.capitulo}-${refContadorPalabras.current - 1}`;
                                const idPalabraSiguiente = `${rutaActiva.capitulo}-${refContadorPalabras.current}`;

                                // Revisa si las palabras vecinas están marcadas
                                const marcaPrevia = palabrasMarcadas[idPalabraPrevia];
                                const marcaSiguiente = palabrasMarcadas[idPalabraSiguiente];

                                // Si las palabras vecinas están marcadas y pertenecen a la misma frase (idGrupo)
                                // Interpretamos que las palabras están conectadas
                                const estaConectado = marcaPrevia && marcaSiguiente && marcaPrevia.idGrupo === marcaSiguiente.idGrupo;

                                // El espacio entre las palabras marcadas, debe comportarse como una parte de la frase
                                return (
                                    <SeparadorConectado
                                        key={`sep-${indiceParte}`}
                                        id={`reader_separador_${idPalabraPrevia}`}
                                        parte={parte}
                                        idGrupo={estaConectado ? marcaPrevia.idGrupo : null}
                                        idPalabraPrevia={idPalabraPrevia}
                                        estaConectado={estaConectado}
                                        alHacerClicPalabra={manejarClicPalabra}
                                        alHacerClicDerechoPalabra={manejarEliminarPalabra}
                                    />
                                );
                            }
                        })}
                    </>
                );
            }
        }
    };

    // Aplicamos la función de transformar el código HTML en componentes de React
    const contenidoRenderizado = parse(contenidoPaginaActual, opcionesDeAnalisis);

    // Representación HTML
    return (
        <div className="reader_contenedor">

            {/* El contenedor donde se muestra los textos del libro */}
            <div
                className={`reader_ventanaVisualizacion ${fuenteTexto} ${panelLateralAbierto ? 'reader_panelAbierto' : ''}`}
                ref={refContenedor}
                style={{ fontSize: `${tamanoTexto}px` }}
                onContextMenu={(e) => e.preventDefault()} // Evitar que salga el menú del navegador
            >

                {/* Si estaCalculando es true, muestra "Loading...", en caso contrario, el contenido de la página */}
                {estaCalculando ? (
                    <div className="reader_cargando">
                        Loading...
                    </div>
                ) : contenidoRenderizado}

            </div>

            {/* La caja de medición, tiene la misma clase y tamaño que la caja de contenido real */}
            <div
                ref={refMedidaOculta}
                className={`reader_ventanaVisualizacion reader_medidaOculta ${fuenteTexto} ${panelLateralAbierto ? 'reader_panelAbierto' : ''}`}
                style={{ fontSize: `${tamanoTexto}px` }}
            />

            {/* La barra de control */}
            <div className="reader_controles">

                {/* Lado izquierdo de la barra */}
                <div className="reader_controlesIzquierda">

                    {/* El botón para volver a la biblioteca */}
                    <button onClick={alVolverBiblioteca} title="Back to Library" className="reader_botonIcono">
                        <ArrowLeft size={18} />
                    </button>

                    {/* El menú desplegable para seleccionar el capítulo */}
                    <select
                        className="reader_selectorCapitulo"
                        value={rutaActiva.capitulo}
                        onChange={manejarSeleccionCapitulo} // Llamar a la función cuando el usuario cambia de capítulo
                        disabled={estaCalculando}
                    >
                        {datosLibro?.capitulos?.map((capituloLibro, indice) => (
                            <option key={indice} value={indice}>
                                {capituloLibro.etiqueta || `Chapter ${indice + 1}`}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Centro de la barra */}
                <div className="reader_controlesCentro">

                    {/* El botón para volver a la página anterior */}
                    <button
                        onClick={irAPaginaAnterior}
                        disabled={esPrimeraPaginaDelLibro || estaCalculando}
                        className="reader_botonIcono"
                    >
                        <ChevronLeft size={18} />
                    </button>

                    {/* Indicador que muestra el capítulo actual y la página actual */}
                    <span className="reader_indicadorPagina">
                        {estaCalculando ? "Calculating..." : `Ch. ${rutaActiva.capitulo + 1} • Pg. ${rutaActiva.paginaCapitulo}`}
                    </span>

                    {/* El botón para ir a la página siguiente */}
                    <button
                        onClick={irAPaginaSiguiente}
                        disabled={estaCalculando || (!bufferSiguientePagina && rutaActiva.capitulo === (datosLibro?.capitulos?.length || 1) - 1)}
                        className="reader_botonIcono"
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>

                {/* Lado derecho de la barra */}
                <div className="reader_controlesDerecha">
                    {/* El botón para abrir el panel lateral */}
                    <button onClick={alternarPanelLateral} className="reader_botonIcono"><Settings size={20} /></button>
                </div>
            </div>
        </div>
    );
};

export default Reader;