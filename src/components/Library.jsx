import { ChevronRight } from 'lucide-react';
import '../assets/Library.css'

////////////////////////////////////////////////////////////////////////////////////////////////
//                                 Componente principal
////////////////////////////////////////////////////////////////////////////////////////////////
const Library = ({
    libros, // La lista de libros
    estaCargando, // El booleano que identifica si los libros ya están cargados
    alSeleccionarLibro,
    progresoLectura // El progreso de lectura del lirbo
}) => {
    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                            Representación de la interfaz
    ////////////////////////////////////////////////////////////////////////////////////////////////

    return (
        // El contenedor principal de la biblioteca
        <div className="library_contenedor">
            {/* Los textos de encabezado */}
            <header className="library_encabezado">
                <h2 className="library_titulo">
                    <span className="library_resaltadoTitulo">Reading</span> Catalog
                </h2>
                <p className="library_subtitulo">
                    Click on a book to begin your learning journey
                </p>
            </header>

            {/* El contenedor en modo grid que muestra todos los libros */}
            <div className="library_cuadricula">
                {/* Si la biblioteca está cargando */}
                {estaCargando ? (
                    <div className="library_textoCentrado library_mensajeCarga">
                        Loading library...
                    </div>
                ) : (// Si la biblioteca ya está cargado, iniciamos un bucle
                    libros.map((libro) => {
                        // Obtenemos el progreso de lectura de este libro
                        const progreso = progresoLectura[libro.id];
                        const porcentajeLeido = progreso ? progreso.porcentaje : 0;

                        return (
                            // La tarjeta del libro
                            <div
                                key={libro.id}
                                className="library_tarjetaLibro"
                                onClick={() => alSeleccionarLibro(libro)}
                            >
                                {/* Las informaciones del libro (título y autor) */}
                                <div className="library_contenidoTarjetaLibro">
                                    <h3 className="library_tituloTarjetaLibro">{libro.metadatos?.titulo || "Untitled Book"}</h3>
                                    <p className="library_autorTarjetaLibro">{libro.metadatos?.autor || 'Unknown Author'}</p>

                                    {/* La barra de progreso */}
                                    <div className="library_contenedorProgreso">
                                        <div className="library_barraProgresoFondo">
                                            <div className="library_barraProgresoLleno" style={{ width: `${porcentajeLeido}%` }}></div>
                                        </div>
                                        <span className="library_textoProgreso">{porcentajeLeido}%</span>
                                    </div>

                                    {/* El texto de indicación */}
                                    <div className="library_pieTarjetaLibro">
                                        <div className="library_accionPie">
                                            <span>{porcentajeLeido > 0 ? "Continue reading" : "Read now"}</span>
                                            <ChevronRight size={16} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
};

export default Library;