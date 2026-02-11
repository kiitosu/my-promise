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

    static resolve(value) {
        // valueがMyPromiseならそのまま返却
        if (value instanceof MyPromise) return value;
        // それ以外はvalueで解決した新しいMyPromiseを返す
        return new MyPromise((resolve) => resolve(value))
    }

    static reject(reason) {
        // rejectは引数がMyPromise出会っても常に新しいPromiseを返す
        return new MyPromise((_,reject) => reject(reason))
    }

    static race(promises) {
        return new MyPromise((resolve, reject) => {
            // promiseの解決をpromiseで待つ。
            // 最初のpromiseが解決されたら new したPromiseのresolve, rejectを呼び出す
            for (let i=0; i< promises.length; i++){
                MyPromise.resolve(promises[i]).then(resolve, reject);
            }
        })
    }

    static all(promises) {
        /*
        Promiseの配列を受け取り、すべてがfulfilledになったら結果を配列で返す
        1つでもrejectedになったら即座にrejectする
        結果の配列は渡した順序を保持(resolveされた順番ではない)
        */
        return new MyPromise((resolve, reject) => {
            const results = [];
            let count = 0;

            if(promises.length === 0) {
                return resolve(results);
            }

            for (let i = 0; i < promises.length; i++) {
                MyPromise.resolve(promises[i]).then(
                    (value) => {
                        // インデックスで順番を保持
                        results[i] = value;
                        // results.lengthは代入した一人は限らないのでcountでチェック
                        count++;
                        if(count === promises.length){
                            resolve(results);
                        }
                    },
                    (reason) => {
                        reject(reason)
                    }
                )
            }
        })
    }

    static allSettled(promises) {
        return new MyPromise((resolve) => {
            const results = [];
            let count = 0;

            if(promises.length == 0){
                return resolve(results);
            }

            for (let i = 0; i < promises.length; i ++){
                MyPromise.resolve(promises[i]).then(
                    (value) => {
                        results[i] = {status: FULFILLED, value};
                        count++;
                        if(count === promises.length){
                            resolve(results);
                        }
                    },
                    (reason) => {
                        results[i] = {status:REJECTED, reason};
                        count++;
                        if(count === promises.length){
                            resolve(results);
                        }
                    }
                )
            }
        })
    }

    static any(promises) {
        // どれか一つでも fulfilled になればOK
        // race とは どれか一つでも settled(fulfilled or rejected) になるかどうかの差がある
        return new MyPromise((resolve, reject) => {
            const reasons = [];
            let count = 0;

            if(promises.length===0){
              return reject(new AggregateError([], 'All promises were rejected'));
            }

            for (let i = 0; i < promises.length; i++){
                MyPromise.resolve(promises[i]).then(
                    (value) => {
                        resolve(value)
                    },
                    (reason) => {
                        reasons[i] = reason;
                        count++;
                        if (count === promises.length){
                            reject(new AggregateError(reasons, "All promises were rejected"))
                        }
                    }
                )
            }
        })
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