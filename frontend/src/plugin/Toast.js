import Swal from "sweetalert2";

const ToastMixin = Swal.mixin({
    toast: true,
    position: "top",
    showConfirmButton: false,
    timer: 2200,
    timerProgressBar: true,
});

function Toast(icon, title, text) {
    return ToastMixin.fire({ icon, title, text });
}

export default Toast;
