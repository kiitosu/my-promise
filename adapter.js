const MyPromise = require('./src/promise')

module.exports = {
    deferred() {
        let resolve, reject;
        const promise = new MyPromise((res, rej) => {
            resolve = res;
            reject = rej
        });
        return {promise, resolve, reject};
    },
    resolved(value){
        return new MyPromise((resolve)=>resolve(value));
    },
    rejected(reason) {
        return new MyPromise((_, reject) => reject(reason));
    },
};