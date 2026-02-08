const PENDING = 'pending';
const FULFILLED = 'fulfilled';
const REJECTED = 'rejected';

class MyPromise {
    constructor(executor) {
        this.state = PENDING;
        this.value = undefined;
        this.reason = undefined;
        this.onFulfilledCallbacks = [];
        this.onRejectedCallbacks = [];

        const resolve = (value) => {
            if (this.state != PENDING) return;
            this.state = FULFILLED;
            this.value = value;
            this.onFulfilledCallbacks.forEach(fn => fn());
        };

        const reject = (reason) => {
            if (this.state != PENDING) return;
            this.state = REJECTED;
            this.reason = reason;
            this.onRejectedCallbacks.forEach(fn => fn());
        };

        try {
            executor(resolve, reject);
        } catch(e){
            reject(e)
        }
    }

    then(onFulfilled, onRejected) {
        // 仕様 2.2.1: 引数が関数でなければ無視(値を素通しさせる)
        onFulfilled = typeof onFulfilled === 'function' ? onFulfilled : (v) => v;
        onRejected = typeof onRejected === 'function' ? onRejected : (r) => {throw r;};

        // 仕様 2.2.7: thenは新しい promiseを返す
        const promise2 = new MyPromise((resolve, reject) => {
            const fulfilledTask = () => {
                // 仕様 2.2.4: コールバックは非同期で実行
                queueMicrotask(() => {
                    try {
                        const x = onFulfilled(this.value);
                        // 仕様 2.2.7.1: 戻り値 x で Promise Resolution Procedureを実行
                        resolvePromise(promise2, x, resolve, reject);
                    } catch (e) {
                        // 仕様 2.2.7.2: 例外が出たら reject
                        reject(e)
                    }
                })
            }

            const rejectedTask = () => {
                queueMicrotask(()=>{
                    try {
                        const x = onRejected(this.reason);
                        resolvePromise(promise2, x, resolve, reject);
                    } catch(e) {
                        reject(e)
                    }
                })
            };

            if (this.state === FULFILLED) {
                fulfilledTask();
            } else if (this.state === REJECTED) {
                rejectedTask();
            } else {
                // pending の場合はコールバック配列に追加して後で実行
                this.onFulfilledCallbacks.push(fulfilledTask);
                this.onRejectedCallbacks.push(rejectedTask);
            }
        })

        return promise2;
    }
}

function resolvePromise(promise2, x, resolve, reject) {
    // 仕様 2.3.1: promiseとxが同じオブジェクトならTypeError
    if (promise2 === x){
        return reject(new TypeError('Chaining cycle detected for promise.'))
    }

    // 仕様 2.3.2 & 2.3.3: xがobjectかfunctionの場合
    if (x !== null && (typeof x === 'object' || typeof x === 'function')) {
        let called = false;

        try {
            // 仕様 2.3.3.1: thenを取得(getterで例外が出る可能性がある)
            const then = x.then;

            if (typeof then === 'function') {
                // 仕様 2.3.3.3: thenをxをthisとして呼び出す
                then.call(
                    x,
                    (y) => {
                        if (called) return;
                        called = true;
                        // 仕様 2.3.3.3.1: 再帰的に解決
                        resolvePromise(promise2, y, resolve, reject);
                    },
                    (r) => {
                        if (called) return;
                        called = true;
                        reject(r);
                    }
                );
            } else {
                // 仕様 2.3.3.4: thenが関数でなければ x でfulfill
                resolve(x);
            }
        } catch(e) {
            // 仕様 2.3.3.2 & 2.3.3.3.4: 例外処理
            if (called) return;
            called = true;
            reject(e);
        }
    } else {
        // 仕様 2.3.4: x がオブジェクトでも関数でもなければ x でfulfill
        resolve(x);
    }
}

module.exports = MyPromise;