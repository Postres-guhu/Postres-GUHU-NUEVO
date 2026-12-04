
/* ==============================
   DATOS DEL PEDIDO - POSTRES GUHU
============================== */

const CLAVE_CARRITO = window.PostresGuhuConfig.CLAVE_CARRITO;
const CLAVE_SOLICITUD_PENDIENTE = window.PostresGuhuConfig.CLAVE_SOLICITUD_PENDIENTE;
const URL_APPS_SCRIPT = window.PostresGuhuConfig.URL_APPS_SCRIPT;
const WHATSAPP_GUHU = window.PostresGuhuConfig.WHATSAPP_GUHU;

const formulario = document.getElementById("formulario-pedido");
const botonConfirmar = document.getElementById("confirmar-pedido");


/* ==============================
   LEER CARRITO
============================== */

function leerCarrito() {
    try {
        const datos = JSON.parse(
            localStorage.getItem(CLAVE_CARRITO) || "[]"
        );

        return Array.isArray(datos) ? datos : [];

    } catch (error) {
        return [];
    }
}


/* ==============================
   VERIFICAR CARRITO
============================== */

function verificarCarrito() {
    const productos = leerCarrito();

    if (productos.length === 0) {
        alert("Tu carrito está vacío. Primero agrega tus postres favoritos.");
        window.location.href = "menu.html";
    }
}


/* ==============================
   PREPARAR ARTÍCULOS
============================== */

function obtenerArticulos(productos) {
    return productos.map(producto => ({
        id: String(producto.id || "").trim(),
        categoria: String(producto.categoria || "").trim(),
        nombre: String(producto.nombre || "Postre"),
        cantidad: Number(producto.cantidad),
        precio: Number(producto.precio)
    }));
}


/* ==============================
   IDENTIFICADOR DE SOLICITUD
============================== */

function obtenerSolicitudId(datos) {

    const contenido = JSON.stringify(datos);

    try {
        const pendiente = JSON.parse(
            localStorage.getItem(CLAVE_SOLICITUD_PENDIENTE) || "null"
        );

        if (
            pendiente &&
            pendiente.contenido === contenido &&
            pendiente.solicitudId
        ) {
            return pendiente.solicitudId;
        }

    } catch (error) {
        console.warn("No se pudo leer la solicitud anterior.");
    }

    const solicitudId =
        "GUHU-" + Date.now() + "-" +
        Math.random().toString(36).substring(2, 8);

    localStorage.setItem(
        CLAVE_SOLICITUD_PENDIENTE,
        JSON.stringify({
            contenido: contenido,
            solicitudId: solicitudId
        })
    );

    return solicitudId;
}


/* ==============================
   MENSAJE DE WHATSAPP
============================== */

function crearMensaje() {

    return `¡Hola, Postres GUHU! 🍮💗

Acabo de registrar mi pedido en su página.

Me gustaría confirmar los detalles de mi solicitud.

¡Gracias! 💕`;
}


/* ==============================
   ENVIAR A GOOGLE EN SEGUNDO PLANO
============================== */

function enviarPedidoEnSegundoPlano(datos, solicitudId) {

    const iframe = document.createElement("iframe");
    const formularioOculto = document.createElement("form");

    const nombreIframe = "guhu_envio_" + solicitudId;

    iframe.name = nombreIframe;
    iframe.style.display = "none";
    iframe.setAttribute("aria-hidden", "true");

    formularioOculto.method = "POST";
    formularioOculto.action = URL_APPS_SCRIPT;
    formularioOculto.target = nombreIframe;
    formularioOculto.style.display = "none";

    const campoDatos = document.createElement("input");

    campoDatos.type = "hidden";
    campoDatos.name = "datos";
    campoDatos.value = JSON.stringify(datos);

    const campoSolicitud = document.createElement("input");

    campoSolicitud.type = "hidden";
    campoSolicitud.name = "solicitudId";
    campoSolicitud.value = solicitudId;

    formularioOculto.appendChild(campoDatos);
    formularioOculto.appendChild(campoSolicitud);

    document.body.appendChild(iframe);
    document.body.appendChild(formularioOculto);

    try {

        // Google recibe la solicitud sin detener la página.

        formularioOculto.submit();

        formularioOculto.remove();

        // El iframe permanece disponible para completar el envío.

        setTimeout(() => {
            iframe.remove();
        }, 120000);

    } catch (error) {

        formularioOculto.remove();
        iframe.remove();

        throw error;
    }
}


/* ==============================
   CONFIRMAR PEDIDO
============================== */

if (formulario && botonConfirmar) {

    let procesandoPedido = false;

    formulario.addEventListener("submit", function(event) {

        event.preventDefault();

        // Evitar múltiples envíos.

        if (procesandoPedido) {
            return;
        }

        const productos = leerCarrito();

        if (productos.length === 0) {

            alert("Tu carrito está vacío.");

            window.location.href = "menu.html";

            return;
        }


        /* VALIDAR PRODUCTOS */

        const productosInvalidos = productos.some(producto =>
            !producto.id ||
            !["Gelatinas", "Especiales", "Pay"].includes(producto.categoria) ||
            !Number.isInteger(Number(producto.cantidad)) ||
            Number(producto.cantidad) < 1 ||
            !Number.isFinite(Number(producto.precio)) ||
            Number(producto.precio) < 0
        );

        if (productosInvalidos) {

            alert(
                "Hay productos con información incompleta. " +
                "Vacía el carrito y vuelve a agregar los productos desde el menú."
            );

            return;
        }


        /* DATOS DEL COMPRADOR */

        const datos = {

            nombre: document.getElementById("nombre").value.trim(),

            edad: document.getElementById("edad").value,

            telefono: document.getElementById("telefono").value.trim(),

            correo: document.getElementById("correo").value.trim(),

            articulos: obtenerArticulos(productos)
        };


        /* VALIDAR FORMULARIO */

        if (!formulario.checkValidity()) {

            formulario.reportValidity();

            return;
        }

        if (
            datos.nombre.length < 2 ||
            datos.nombre.length > 100 ||
            !/^[0-9]{10}$/.test(datos.telefono) ||
            datos.correo.length > 254
        ) {

            alert("Revisa que el nombre, teléfono y correo sean válidos.");

            return;
        }


        /* VERIFICAR CONFIGURACIÓN */

        if (!URL_APPS_SCRIPT || !WHATSAPP_GUHU) {

            alert("No se encontró la configuración de Google o WhatsApp.");

            return;
        }


        /* ABRIR WHATSAPP DESDE EL PRIMER CLIC */

        const ventanaWhatsApp = window.open("about:blank", "_blank");

        if (!ventanaWhatsApp) {

            alert(
                "Tu navegador bloqueó la ventana de WhatsApp.\n\n" +
                "Permite las ventanas emergentes para continuar con tu pedido."
            );

            return;
        }


        /* BLOQUEAR DOBLE CLIC */

        procesandoPedido = true;

        botonConfirmar.disabled = true;

        botonConfirmar.textContent = "Enviando tu solicitud...";


        try {

            /* GENERAR IDENTIFICADOR */

            const solicitudId = obtenerSolicitudId(datos);


            /* ENVIAR A GOOGLE SIN ESPERAR RESPUESTA */

            enviarPedidoEnSegundoPlano(datos, solicitudId);


            /* PREPARAR WHATSAPP */

            const mensaje = crearMensaje();

            const enlaceWhatsApp =
                `https://wa.me/${WHATSAPP_GUHU}?text=${encodeURIComponent(mensaje)}`;


            /* ABRIR WHATSAPP INMEDIATAMENTE */

            ventanaWhatsApp.location.replace(enlaceWhatsApp);


            /* RESTABLECER BOTÓN */

            botonConfirmar.disabled = false;

            botonConfirmar.textContent =
                "Confirmar mis datos y continuar →";

            procesandoPedido = false;


        } catch (error) {

            console.error("ERROR AL PROCESAR PEDIDO:", error);

            if (!ventanaWhatsApp.closed) {
                ventanaWhatsApp.close();
            }

            alert(
                "Ocurrió un problema al preparar tu solicitud.\n\n" +
                "Inténtalo nuevamente."
            );

            botonConfirmar.disabled = false;

            botonConfirmar.textContent =
                "Confirmar mis datos y continuar →";

            procesandoPedido = false;
        }

    });

} else {

    console.error(
        "No se encontró el formulario o el botón de confirmar pedido."
    );

}


/* ==============================
   INICIAR
============================== */

document.addEventListener("DOMContentLoaded", verificarCarrito);
