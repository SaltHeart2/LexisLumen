import ePub from 'epubjs'; // Librería para descomprimir y entender la estructura de un archivo EPUB

// Función para extraer la información general del libro
// La entrada arrayBuffer es el archivo .epub convertido en formato binario
export const cargarEpub = async (arrayBuffer) => {
    const libro = ePub(arrayBuffer); // Usamos ePub para construir un objeto libro
    await libro.ready; // Esperar que el libro se construye por completo

    // Datos fundamentales de un libro
    const { title, creator } = await libro.loaded.metadata; // Título y autor del libro
    
    // El orden de las páginas del libro (en EPUB se dividen el contenido en diferentes archivos HTML)
    const spine = await libro.loaded.spine; // La información de archivo .opf
    const navegacion = await libro.loaded.navigation; // La información de archivo .ncx

    // La lista para guardar el enlace (el archivo que apunta) 
    // y la etiqueta (el nombre del capítulo) de los capítulos
    const tocPlano = [];
    const capitulos = []; // La lista para guardar los capítulos ordenados

    // Comprobar si el libro realmente tiene un índice
    if (navegacion && navegacion.toc) {

        // Leer cada elemento del índice y procemsamos cada uno de ellos con un bucle
        const extraerEtiquetas = (elementos) => {
            elementos.forEach(elemento => {

                // Guardamos el enlace y la etiqueta
                tocPlano.push({
                    enlace: elemento.href,
                    etiqueta: elemento.label.trim()
                });

                // Si dentro de un capítulo hay subcapítulos, también se procesa con la función
                if (elemento.subitems && elemento.subitems.length > 0) {
                    extraerEtiquetas(elemento.subitems);
                }
            });
        };

        extraerEtiquetas(navegacion.toc);
        // console.log(tocPlano);
    }

    // Iniciamos un bucle por el orden de lectura de todas las páginas
    for (let indiceOriginal = 0; indiceOriginal < spine.spineItems.length; indiceOriginal++) {
        const elemento = spine.spineItems[indiceOriginal]; // El archivo HTML
        const rutaFisica = elemento.href; // El enlace del archivo HTML
        // console.log(rutaFisica);

        // Buscamos los títulos que pertenece a este archivo
        // Los enlaces del libro suelen tener anclas, hay que cortarlo y comparar con nuestra rutaFisica
        const tocsDelArchivo = tocPlano.filter(t => t.enlace.split('#')[0] === rutaFisica);

        // Si el archivo HTML no tiene ningún capítulo asignado
        if (tocsDelArchivo.length === 0) {
            // Ignoramos el primer elemento si no tiene nombre en el índice (suele ser la portada)
            if (indiceOriginal === 0) continue;

            capitulos.push({
                id: elemento.idref,
                rutaFisica: rutaFisica,
                esPrimeroDelArchivo: true, // Es el primer fragmento del archivo
                indice: capitulos.length, // El nuevo número de orden (0, 1, 2...)
                etiqueta: `Sección ${capitulos.length + 1}` // El nombre del capítulo
            });
        }
        // Si el archivo HTML contiene solo un capítulo
        else if (tocsDelArchivo.length === 1) {
            capitulos.push({
                id: elemento.idref,
                rutaFisica: rutaFisica,
                anclaActual: tocsDelArchivo[0].enlace.split('#')[1], // Extraer el id del capítulo
                anclaSiguiente: null,
                esPrimeroDelArchivo: true,
                indice: capitulos.length,
                etiqueta: tocsDelArchivo[0].etiqueta
            });
        }
        // Si contiene varios capítulos dentro de un mismo archivo HTML
        else {
            let documentoRaw; // El string de contenido HTML

            try {
                // Descargamos el contenido HTML de este archivo
                documentoRaw = await libro.load(rutaFisica);
            } catch (e) {
                documentoRaw = null;
            }

            let documento = null; // El objeto DOM del contenido

            if (typeof documentoRaw === 'string') {
                // Convertir el texto HTML en DOM
                documento = new DOMParser().parseFromString(documentoRaw, "application/xhtml+xml");
            } else if (documentoRaw instanceof Document) {
                // Si ya es un DOM válido, no hace falta la conversión
                documento = documentoRaw;
            }

            let tocsValidos = []; // La lista de capítulos limpios
            let tocFusionado = null; // La combinación de títulos

            // Iniciamos un bucle que recorre cada capítulo
            for (let i = 0; i < tocsDelArchivo.length; i++) {
                const toc = tocsDelArchivo[i]; // El capítulo

                // Si tocFusionado es null
                if (!tocFusionado) {
                    tocFusionado = { ...toc };
                } else {
                    // Evitar duplicados
                    if (!tocFusionado.etiqueta.includes(toc.etiqueta)) {
                        // Ir acumulando el título
                        tocFusionado.etiqueta += ` - ${toc.etiqueta}`;
                    }
                }

                // Obtenemos el id del capítulo actual y del siguiente capítulo
                const anclaActual = tocFusionado.enlace.split('#')[1];
                const anclaSiguiente = i < tocsDelArchivo.length - 1 ? tocsDelArchivo[i + 1].enlace.split('#')[1] : null;

                let esMuyCorto = false; // El booleano para identificar si es un título separado

                // Calculamos cuántos textos hay entre este capítulo y el siguiente
                if (documento && anclaActual && anclaSiguiente) {
                    // Encontramos los nodos de inicio y de fin para hacer cálculos
                    const nodoInicio = documento.getElementById(anclaActual)
                        || documento.querySelector(`[name="${anclaActual}"]`);
                    const nodoFin = documento.getElementById(anclaSiguiente)
                        || documento.querySelector(`[name="${anclaSiguiente}"]`);

                    // Seleccionar el contenido entre los nodos
                    const rango = documento.createRange();
                    rango.setStartBefore(nodoInicio);
                    rango.setEndBefore(nodoFin);

                    // Si el contenido entre los nodos hay menos de 50 letras
                    if (rango.cloneContents().textContent.trim().length < 50) {
                        esMuyCorto = true; // Consideramos que es un título separado
                    }

                }

                // Si el contenido entre los nodos es suficientemente largo, lo guardamos en la lista definitiva
                if (!esMuyCorto) {
                    tocsValidos.push({
                        ...tocFusionado,
                        anclaSiguiente: anclaSiguiente // Anotar dónde empieza y dónde termina
                    });
                    tocFusionado = null; // Reiniciar para el próximo capítulo
                }
            }

            // Añadimos los capítulos limpios a nuestra lista de capítulos ordenados
            tocsValidos.forEach((toc, i) => {
                capitulos.push({
                    id: `${elemento.idref}_${i}`,
                    rutaFisica: rutaFisica,
                    anclaActual: toc.enlace.split('#')[1],
                    anclaSiguiente: toc.anclaSiguiente,
                    esPrimeroDelArchivo: i === 0, // Solo el primer capítulo del archivo devuelve true
                    indice: capitulos.length,
                    etiqueta: toc.etiqueta
                });
            });
        }
    }

    // Devolver los datos del libro
    return {
        instancia: libro,
        metadatos: {
            titulo: title || "Untitled Book",
            autor: creator || "Unknown"
        },
        capitulos: capitulos
    };
};

// La función para obtener contenido de un capítulo específico
// Lo usamos cuando el usuario quiere saltar de capítulo (ej. Leyendo el capítulo 1 y quiere saltar a capítulo 10)
export const obtenerContenidoCapitulo = async (instanciaLibro, capituloObj) => {
    try {
        // Pedir la carga del capítulo específico
        let documento = await instanciaLibro.load(capituloObj.rutaFisica);

        if (typeof documento === 'string') {
            // Convertir el texto HTML en DOM
            documento = new DOMParser().parseFromString(documento, "application/xhtml+xml");
        }

        // Si este capítulo solo tiene un capítulo, devuelve todo el contenido
        if (!capituloObj.anclaActual) {
            return documento.body ? documento.body.innerHTML : "";
        }

        // Recortamos el contenido del capítulo actual hasta el siguiente
        const rango = documento.createRange();

        // Si es el primer capítulo de este archivo (un archivo puede tener contenidos de varios capítulos)
        if (capituloObj.esPrimeroDelArchivo && documento.body.firstChild) {
            rango.setStartBefore(documento.body.firstChild); // Empezamos a cortar justo antes del título
        } else {
            // Si este archivo contiene varios capítulos, tenemos que buscar dónde empieza el nuestro
            const nodoInicio = documento.getElementById(capituloObj.anclaActual)
                || documento.querySelector(`[name="${capituloObj.anclaActual}"]`);

            rango.setStartBefore(nodoInicio); // Empezamos a cortar justo antes del título
        }

        if (capituloObj.anclaSiguiente) {
            // Buscamos dónde empieza el siguiente capítulo para saber dónde es el fin del rango de contenido
            const nodoFin = documento.getElementById(capituloObj.anclaSiguiente)
                || documento.querySelector(`[name="${capituloObj.anclaSiguiente}"]`);

            rango.setEndBefore(nodoFin); // Cortamos justo antes del siguiente capítulo

        } else {
            // Si es el último capítulo del archivo, cortamos hasta el final
            if (documento.body.lastChild) rango.setEndAfter(documento.body.lastChild);
            // console.log(111);
        }

        // Extraemos el contenido recortado y lo convertimos en HTML
        const fragmento = rango.cloneContents();
        const divContenedor = documento.createElement('div');
        divContenedor.appendChild(fragmento);

        return divContenedor.innerHTML;

    } catch (error) {
        console.error("Error loading chapter:", error);
        return "<p>Error loading content</p>";
    }
};