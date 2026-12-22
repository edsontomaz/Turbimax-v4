import { ToastContainer } from "@weg-react-ui/overlay";

export const ToastBootstrap = () => {
    return (
        <ToastContainer
            className="top-16!"
            containerId="root"
            animation="bounce"
            position="top-right"
            autoClose={3000}
            newestOnTop
        />
    );
};
