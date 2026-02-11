// node ./src/test.js で実行します

import { createRequire } from 'module';
import { resolve } from 'path';
const require = createRequire(import.meta.url);
const MyPromise = require('./promise');

// セクション1: resolve/reject
console.log("=".repeat(12));
console.log("resolve/reject");
console.log("=".repeat(12));
await MyPromise.all([
    // resolve
    MyPromise.resolve(42).then((v)=>console.log('resolve:', v)),
    //reject
    MyPromise.reject('error').then(null, (r) => console.log('reject:', r))
]);

const p1 = new MyPromise((resolve) => resolve(100));
const p2 = MyPromise.resolve(p1);
console.log('same instance:', p1===p2);

// セクション2: race
console.log("=".repeat(12));
console.log("race");
console.log("=".repeat(12));

await MyPromise.all([
    // テスト1: 最初にresolveされたものが返る
    MyPromise.race([
        new MyPromise((resolve)=>setTimeout(()=>resolve("p1"), 3000)),
        new MyPromise((resolve)=>setTimeout(()=>resolve("p2"), 1000))
    ]).then((v)=>{console.log("race result", v)}),

    // テスト2: rejectが最初ならrejectされる
    MyPromise.race([
        new MyPromise((resolve)=>setTimeout(()=>resolve("p3"), 3000)),
        new MyPromise((_,reject)=>setTimeout(()=>reject("p4 error"), 1000))
    ]).then(
        (v) => console.log("resolve does not called", v),
        (r) => console.log("rejected:", r)
    ),

    // テスト: 普通の値が混ざっている場合
    MyPromise.race([
        new MyPromise((resolve)=>setTimeout(()=>resolve("p5"),1000)),
        42
    ]),

    // null が含まれる場合
    MyPromise.race([
        new MyPromise((resolve)=>setTimeout(() => resolve("p6"), 1000)),
        null
    ]).then((v) => console.log("test4:", v))
]);

// セクション3: all
console.log("=".repeat(12));
console.log("all");
console.log("=".repeat(12));

await (async () => {
      // テスト1: 全てfulfilled
      await MyPromise.all([
        MyPromise.resolve(1),
        MyPromise.resolve(2),
        MyPromise.resolve(3)
      ]).then((v)=>console.log("all fulfilled:", v));

      // テスト2: 順序が保証されるか(完了タイミングが遅いものが先にある)
      await MyPromise.all([
        new MyPromise((resolve) => setTimeout(() => resolve("slow"), 2000)),
        new MyPromise((resolve) => setTimeout(() => resolve("fast"), 3000))
      ]).then((v) => console.log("order preserved:", v));

      // テスト3: 1つでもrejectされたらreject
      await MyPromise.all([
        MyPromise.resolve(1),
        MyPromise.reject("fail"),
        MyPromise.resolve(3)
      ]).then(
        (v) => console.log("should not reach:", v),
        (r) => console.log("rejected:", r)
      );

      // テスト4: から配列
      await MyPromise.all([]).then((v) => console.log("empty", v));

})();

// セクション4: allSettled
console.log("=".repeat(12));
console.log("allSettled");
console.log("=".repeat(12));

await MyPromise.all([
    // テスト1: 全てfulfilled
    MyPromise.allSettled([
        MyPromise.resolve(1),
        MyPromise.resolve(2)
    ]).then((v)=>console.log("all fulfilled:", v)),

    // テスト2: fulfilled と rejected が混在
    MyPromise.allSettled([
        MyPromise.resolve("OK"),
        MyPromise.reject("FAILED")
    ]).then((v)=>console.log("mixed:", v)),

    // テスト3: 全て rejected
    MyPromise.allSettled([
        MyPromise.reject("FILED"),
        MyPromise.reject("FAILED")
    ]).then((v)=>console.log("all rejected:", v)),

    // テスト4: 空配列
    MyPromise.allSettled([]).then((v) => console.log("empty", v))
]);

// セクション5: any
console.log("=".repeat(12));
console.log("any");
console.log("=".repeat(12));

await MyPromise.all([
    // テスト1: 最初にfulfilledされたものが返る
    MyPromise.any([
        new MyPromise((resolve) => setTimeout(() => resolve("slow"), 2000)),
        new MyPromise((resolve) => setTimeout(() => resolve("fast"), 500))
    ]).then((v) => console.log("first fulfilled:", v)),

    // テスト2: rejectを飛ばしてfulfilledを採用
    MyPromise.any([
        MyPromise.reject("e1"),
        MyPromise.reject("e2"),
        MyPromise.resolve("ok")
    ]).then((v)=>console.log("skip rejected:", v)),

    // テスト3: 全てrejectedならAggregateError
    MyPromise.any([
        MyPromise.reject("e1"),
        MyPromise.reject("e2"),
    ]).then(null, (err) => {
        console.log("all rejected:", err.message);
        console.log("errors:", err.errors);
    }),

    // テスト4: 空配列
    MyPromise.any([]).then(null, (err)=> {
        console.log("empty:", err.message)
    })
]);
