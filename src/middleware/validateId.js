// Validate positive integer route parameters.
export function validateId(paramName) {
    return (req, res, next) => {
        const value = req.params[paramName];

        if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
            return res.status(400).json({
                message: `Invalid ${paramName}.`,
            });
        }

        return next();
    };
}
