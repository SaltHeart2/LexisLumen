import { useState, useRef, useEffect } from 'react';
import '../assets/Word.css'

////////////////////////////////////////////////////////////////////////////////////////////////
//                          Componente Principal Word
////////////////////////////////////////////////////////////////////////////////////////////////

const Word = ({
    texto, // La palabra
    id, // El identificador de DOM (estructura: word_identificador_capítulo-indíceDePalabra)
    indice, // El índice único (estructura: capítulo-indíceDePalabra)
    estaMarcada, // El booleano para saber si esta palabra está marcada
    traduccion, // La traducción de esta palabra
    datosMarca, // Los datos de esta palabra
    panelLateralAbierto, // El booleano para saber si el panel lateral está abierto
    alHacerClicPalabra,
    alHacerClicDerechoPalabra
}) => {
    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                          Definición de las variables necesarias
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // Booleano para saber si el puntero del ratón está tocando esta palabra
    const [estaSobreLocal, setEstaSobreLocal] = useState(false);
    // Booleano para saber si el puntero del ratón está tocando esta frase (palabras vecinas marcadas)
    const [estaSobreGrupo, setEstaSobreGrupo] = useState(false);

    const esPalabraValida = /\w/.test(texto); // Comprobar si el texto tiene letras o números

    const refTiempoEsperaRaton = useRef(null); // Para controlar el cierre del tooltip
    const refEnvoltorioInformacion = useRef(null); // Para calcular la posición del tooltip

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                              Funciones de manejo de eventos
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // Manejar el comportamiento de la palabra cuando el ratón entra
    const manejarEntradaRaton = () => {
        // Si hay un temporizador activo, lo cancelamos
        if (refTiempoEsperaRaton.current) clearTimeout(refTiempoEsperaRaton.current);

        setEstaSobreLocal(true); // Actualizar el estado de estaSobreLocal

        // Si pertenece a un grupo (está marcada)
        if (datosMarca?.idGrupo) {
            // Hemos creado dos eventos personalizados y envíamos estos eventos a nivel global
            window.dispatchEvent(new CustomEvent('word-group-cancel-leave', { detail: { groupId: datosMarca.idGrupo } }));
            window.dispatchEvent(new CustomEvent('word-group-hover', { detail: { groupId: datosMarca.idGrupo, isHovered: true } }));
        }
        else {
            // console.log(1);
        }
    };

    // Manejar el comportamiento de la palabra cuando el ratón sale
    const manejarSalidaRaton = () => {
        // Creamos un temporizador
        refTiempoEsperaRaton.current = setTimeout(() => {

            setEstaSobreLocal(false); // Actualizar el estado de estaSobreLocal

            // Si pertenece a un grupo (está marcada)
            if (datosMarca?.idGrupo) {
                // Envíamos el evento personalizado 'word-group-hover' a nivel global
                window.dispatchEvent(new CustomEvent('word-group-hover', { detail: { groupId: datosMarca.idGrupo, isHovered: false } }));
            }
        }, 150);
    };

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                                     Efectos de React
    ////////////////////////////////////////////////////////////////////////////////////////////////

    useEffect(() => {
        // La función que ejecuta cuando el usuario toca el grupo de palabras marcadas
        const manejarEntradaGrupo = (e) => {
            if (datosMarca?.idGrupo && e.detail.groupId === datosMarca.idGrupo) {
                setEstaSobreGrupo(e.detail.isHovered); // Actualizar el estado de estaSobreGrupo
            }
        };

        // La función para cancelar el cierre del tooltip
        const manejarCancelarSalida = (e) => {
            if (datosMarca?.idGrupo && e.detail.groupId === datosMarca.idGrupo) {
                // Si hay un temporizador activo
                if (refTiempoEsperaRaton.current) {
                    clearTimeout(refTiempoEsperaRaton.current); // Cancelamos el temporizador
                    refTiempoEsperaRaton.current = null; // Limpiamos la referencia
                    setEstaSobreLocal(false); // Desactivar el hover sobre la palabra
                }
                // console.log("prueba");
            }
        };

        // Escuchar los eventos y enlazar las funciones que ejecuta cuando detecta el evento
        window.addEventListener('word-group-hover', manejarEntradaGrupo);
        window.addEventListener('word-group-cancel-leave', manejarCancelarSalida);

        // Limpiar los listeners creados
        return () => {
            // console.log("Listeners limpiados");
            window.removeEventListener('word-group-hover', manejarEntradaGrupo);
            window.removeEventListener('word-group-cancel-leave', manejarCancelarSalida);
        };
    }, [datosMarca?.idGrupo]); // Dependencia del efecto
    // Se ejecuta cada vez que renderizamos una palabra, y cuando marcamos o desmarcamos las palabras

    // El booleano que identifica si esta palabra debe mostrar el tooltip de traducción
    // Solo se activa cuando: está marcada + el ratón está tocando + es una palabra suelta o central de una frase
    const deberiaMostrarInformacion = estaMarcada && (estaSobreLocal || estaSobreGrupo) && (datosMarca?.esCentro || !datosMarca?.idGrupo);

    useEffect(() => {
        // Si hay que mostrar el tooltip
        if (deberiaMostrarInformacion) {
            // Calculamos la posición del tooltip
            const calcularPosicionCentro = () => {
                const elementoSpan = refEnvoltorioInformacion.current; // El contenedor del texto de la traducción

                // Buscamos hacia arriba el contenedor principal (word_envoltorio)
                const elementoPalabraPadre = elementoSpan.closest('.word_envoltorio')
                // console.log(elementoPalabraPadre);

                // Reseteamos el tooltip
                elementoSpan.classList.remove('word_voltearAbajo');
                elementoSpan.style.setProperty('--informacionIzquierda', '50%');
                elementoSpan.style.setProperty('--transformacionInformacion', 'translateX(-50%)');
                elementoSpan.style.right = 'auto';

                // Obtener el tamaño del contenedor del texto de la traducción
                const limitesInformacion = elementoSpan.getBoundingClientRect();
                // Obtener el tamaño del contenedor principal de una palabra
                const limitesPalabra = elementoPalabraPadre.getBoundingClientRect();

                // Calcular el centro horizontal de la palabra
                // Depende del tamaño del monitor, en un ordenador de 1920x1080, este valor tiene un rango [0, 1920]
                let centroHorizontalGrupo;

                // Seleccionamos todas las palabras y separadores que tienen este idGrupo
                // Puede ser una palabra individual o una frase
                const nodosDelGrupo = document.querySelectorAll(`[data-group="${datosMarca.idGrupo}"]`);

                if (nodosDelGrupo.length > 0) {
                    let bordeIzquierdoMinimo = Infinity;
                    let bordeDerechoMaximo = -Infinity;
                    let bordeSuperiorMasAlto = Infinity;

                    // Iniciamos un bucle que recorre cada nodo de la frase
                    nodosDelGrupo.forEach(nodo => {
                        const rectangulo = nodo.getBoundingClientRect(); // El tamaño del contenedor de la frase
                        // Encontrar la línea más alta de la frase
                        if (rectangulo.top < bordeSuperiorMasAlto) bordeSuperiorMasAlto = rectangulo.top;
                    });

                    // Iniciamos un bucle que recorre cada nodo de la frase
                    nodosDelGrupo.forEach(nodo => {
                        const rectangulo = nodo.getBoundingClientRect(); // El tamaño del contenedor de la frase
                        // console.log(rectangulo.top, bordeSuperiorMasAlto);

                        // Si la frase está en la misma línea
                        if (Math.abs(rectangulo.top - bordeSuperiorMasAlto) < 1) {
                            // Buscamos el inicio y el fin de la frase (borde izquierdo y derecho)
                            if (rectangulo.left < bordeIzquierdoMinimo) bordeIzquierdoMinimo = rectangulo.left;
                            if (rectangulo.right > bordeDerechoMaximo) bordeDerechoMaximo = rectangulo.right;
                        }
                    });

                    // Calculamos el centro de la frase
                    if (bordeIzquierdoMinimo !== Infinity && bordeDerechoMaximo !== -Infinity) {
                        centroHorizontalGrupo = bordeIzquierdoMinimo + (bordeDerechoMaximo - bordeIzquierdoMinimo) / 2;
                    }
                }

                // Como tenemos un panel lateral, hay que asegurar que el tooltip mostrada no se tape
                let limiteDerechoPantalla;

                // Buscamos hacia arriba el contenedor del lector (reader_ventanaVisualizacion)
                const contenedorLector = elementoSpan.closest('.reader_ventanaVisualizacion');
                // Obtenemos eL límite derecho del contenedor del lector
                limiteDerechoPantalla = contenedorLector.getBoundingClientRect().right;

                // Si el panel lateral está abierto
                if (panelLateralAbierto) {
                    // Restamos el ancho del panel (320px) para ajustar el límite derecho
                    const anchoPanel = 320;
                    limiteDerechoPantalla = window.innerWidth - anchoPanel;
                }

                const margenHorizontalPantalla = 20; // El margen horizontal que queremos dejar
                const mitadAnchoInformacion = limitesInformacion.width / 2; // La mitad del ancho del tooltip
                let centroInformacionAjustadoX = centroHorizontalGrupo; // El variable que ajusta el centro del tooltip

                // console.log("centroInformacionAjustadoX:", centroInformacionAjustadoX);
                // console.log("mitadAnchoInformacion:", mitadAnchoInformacion);

                // Si es una palabra muy pegada a la izquierda, el tooltip puede salir fuera de la pantalla
                if (centroInformacionAjustadoX - mitadAnchoInformacion < margenHorizontalPantalla) {
                    // Empujamos el tooltip hacia adentro
                    centroInformacionAjustadoX = margenHorizontalPantalla + mitadAnchoInformacion;
                }

                // Si es una palabra muy pegada a la derecha, el tooltip puede ser tapada por el panel lateral
                else if (centroInformacionAjustadoX + mitadAnchoInformacion > limiteDerechoPantalla - margenHorizontalPantalla) {
                    // Empujamos el tooltip hacia adentro
                    centroInformacionAjustadoX = limiteDerechoPantalla - margenHorizontalPantalla - mitadAnchoInformacion;
                }

                // Calculamos el desplazamiento horizontal
                const centroHorizontalPalabraPadre = limitesPalabra.left + (limitesPalabra.width / 2);
                const desplazamientoXFinal = centroInformacionAjustadoX - centroHorizontalPalabraPadre;

                // console.log("Centro de tooltip:", centroInformacionAjustadoX);
                // console.log("Centro de frase:", centroHorizontalPalabraPadre);
                // console.log("Desplazamiento horizontal:", desplazamientoXFinal);

                // Aplicamos el desplazamiento
                // Ej. Si desplazamientoX es 30, empuja el tooltip hacia derecha 30px, y si es -30, hacia izquierda 30px
                elementoSpan.style.setProperty('--transformacionInformacion', `translateX(calc(-50% + ${desplazamientoXFinal}px))`);

                const alturaCabeceraNavegacion = 5; // El margen vertical que queremos dejar
                // Si es una palabra de la primera línea, el tooltip puede salir fuera de la pantalla (por arriba)
                if (limitesInformacion.top < alturaCabeceraNavegacion) {
                    // Añadimos un estilo para que el tooltip aparezca por debajo de la palabra
                    elementoSpan.classList.add('word_voltearAbajo');
                }
            };

            // Ejecutar la función
            calcularPosicionCentro();
        }
    }, [deberiaMostrarInformacion, traduccion, datosMarca?.idGrupo, panelLateralAbierto]);
    // Dependencia del efecto (este código ejecuta cuando cambia estos datos)

    useEffect(() => {
        let temporizadorEventos; // El temporizador de eventos

        // Cuando el ratón está tocando a la palabra y la palabra pertenece a un grupo
        if (estaSobreLocal && datosMarca?.idGrupo) {
            // Cuando marcamos una palabra, React lo vuelve a renderizar pero nuestra ratón ya está encima de ella
            // Tenemos que enviar los eventos personalizados cuando detecta este tipo de actualizaciones (con pequeño delay)
            temporizadorEventos = setTimeout(() => {
                window.dispatchEvent(new CustomEvent('word-group-cancel-leave', { detail: { groupId: datosMarca.idGrupo } }));
                window.dispatchEvent(new CustomEvent('word-group-hover', { detail: { groupId: datosMarca.idGrupo, isHovered: true } }));
            }, 10);
        }

        return () => clearTimeout(temporizadorEventos);
    }, [estaSobreLocal, estaSobreGrupo, traduccion, datosMarca?.idGrupo]);
    // Dependencia del efecto (este código ejecuta cuando cambia estos datos)

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                             Representación de la interfaz
    ////////////////////////////////////////////////////////////////////////////////////////////////

    return (
        // El contenedor principal para interactuar y capturar eventos
        <span
            className="word_envoltorio"
            data-group={datosMarca?.idGrupo}
            onMouseEnter={manejarEntradaRaton}
            onMouseLeave={manejarSalidaRaton}
        >
            {/* El texto visible */}
            <span
                id={id}
                onClick={() => esPalabraValida && alHacerClicPalabra(texto, indice)}
                onContextMenu={(e) => {
                    e.preventDefault();
                    if (esPalabraValida) alHacerClicDerechoPalabra(indice);
                }}
                className={`word_texto ${estaMarcada ? 'word_marcado' : ''}`}
            >
                {texto}
            </span>

            {deberiaMostrarInformacion && (
                // El tooltip (está oculto por defecto)
                <span className="word_informacionEmergente">
                    {/* El contenedor del texto de la traducción */}
                    <span ref={refEnvoltorioInformacion}>
                        {traduccion || 'Loading...'}
                    </span>
                </span>
            )}
        </span>
    );
};

export default Word;