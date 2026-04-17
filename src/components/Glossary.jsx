import { ArrowLeft, Trash2, Volume2, BookA } from 'lucide-react';
import '../assets/Glossary.css'

////////////////////////////////////////////////////////////////////////////////////////////////
//                                 Componente principal
////////////////////////////////////////////////////////////////////////////////////////////////
const Glossary = ({
    glosario, // La lista de palabras guardadas
    alVolver,
    alEliminar,
    reproducirPronunciacion
}) => {

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                            Representación de la interfaz
    ////////////////////////////////////////////////////////////////////////////////////////////////
    return (
        // El contenedor principal del glosario
        <div className="glossary_contenedor">
            {/* La zona del encabezado */}
            <header className="glossary_encabezado">
                <div className="glossary_encabezadoInterior">
                    {/* El botón para volver a la vista de biblioteca */}
                    <button onClick={alVolver} className="glossary_botonSecundario">
                        <ArrowLeft size={20} />
                    </button>

                    {/* El título de la vista */}
                    <h1 className="glossary_titulo">My Glossary ({glosario.length})</h1>
                </div>
            </header>

            {/* Cuando no tenemos ninguna palabra guardada en la lista de glosario */}
            {glosario.length === 0 ? (
                <div className="glossary_bibliotecaVacia">
                    <BookA size={48} opacity={0.3} />
                    <p>You haven't saved any words yet</p>
                </div>
            ) : (// En caso contrario, si existe alguna palabra guardada

                // El contenedor en modo grid que muestra todos las palabras
                <div className="glossary_cuadricula">
                    {/* Iniciamos un bucle que recorre cada elemento del glosario */}
                    {glosario.map((elementoGlosario) => (
                        // La tarjeta de la palabra
                        <div key={elementoGlosario.id} className="glossary_tarjeta">
                            <div className="glossary_encabezadoTarjeta">
                                {/* La palabra original */}
                                <h3 className="glossary_palabra">{elementoGlosario.original}</h3>

                                {/* El botón para reproducir su pronunciación */}
                                <button
                                    className="glossary_botonIcono"
                                    onClick={() => reproducirPronunciacion(elementoGlosario.original, elementoGlosario.idiomaOrigen)}
                                    title="Listen"
                                >
                                    <Volume2 size={18} />
                                </button>
                            </div>

                            {/* La traducción de la palabra */}
                            <p className="glossary_traduccion">{elementoGlosario.traducido}</p>

                            <div className="glossary_pie">
                                {/* Mostrar a qué libro pertenece la palabra */}
                                <span className="glossary_contexto">Book: {elementoGlosario.contexto}</span>

                                {/* El botón para eliminar la palabra */}
                                <button
                                    className="glossary_botonEliminarTexto"
                                    onClick={() => alEliminar(elementoGlosario.id)}
                                >
                                    <Trash2 size={16} /> Delete
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Glossary;