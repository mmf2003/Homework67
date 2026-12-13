export function waitForDrain(res) {
    return new Promise((resolve, reject) => {
        function cleanup() {
            res.removeListener("drain", onDrain);
            res.removeListener("close", onClose);
            res.removeListener("error", onError);
        }

        function onDrain() {
            cleanup();
            resolve(true);
        }

        function onClose() {
            cleanup();
            resolve(false);
        }

        function onError(error) {
            cleanup();
            reject(error);
        }

        if (res.destroyed || res.writableEnded) {
            resolve(false);
            return;
        }

        res.once("drain", onDrain);
        res.once("close", onClose);
        res.once("error", onError);
    });
}

export async function writeChunk(res, chunk) {
    if (res.destroyed || res.writableEnded) {
        return false;
    }

    const canContinue = res.write(chunk);

    if (canContinue) {
        return true;
    }

    return waitForDrain(res);
}
