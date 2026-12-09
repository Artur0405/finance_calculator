import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, decimal } from '../js/finance.mjs';

const base = {mode:'deposit', amount:'1000', addition:'100', rate:'12', months:2};
test('Пополнение в конце месяца независимо от капитализации', () => {
  for (const [reinvest, topup, balance, income, paid] of [
    [false,false,100000n,2000n,2000n], [true,false,102010n,2010n,0n],
    [false,true,120000n,2100n,2100n], [true,true,122110n,2110n,0n]
  ]) {
    const result = calculate({...base, reinvest, topup});
    assert.equal(result.main,balance);
    assert.deepEqual(result.details,[topup ? 120000n : 100000n,income,paid]);
  }
});
test('Нулевая ставка и дробный ежемесячный платёж', () => {
  const result = calculate({...base, mode:'without', rate:'0', months:3});
  assert.deepEqual(result.rows.map(row => row[1]),[33333n,33334n,33333n]);
  assert.deepEqual(result.details,[100000n,0n,100000n]);
});
test('Один месяц, взнос в деньгах и в процентах', () => {
  for (const [unit,down] of [['%','20'],['money','200']]) {
    const result = calculate({...base,mode:'with', unit,down,months:1});
    assert.deepEqual(result.rows,[[1,80800n,80000n,800n,0n]]);
  }
});
test('Предельные значения и точность при высокой ставке', () => {
  const data = {...base,amount:'1000000000000000',rate:'10000',months:12000};
  for (const currency of ['AMD','USD','EUR']) {
    const result = calculate({...data,currency,mode:'without'});
    assert.equal(result.rows.at(-1)[4],0n);
    assert.equal(result.rows.reduce((sum,row) => sum+row[2],0n),decimal(data.amount));
  }
  assert.throws(() => calculate({...data,rate:'10000.01'}));
  assert.throws(() => calculate({...data,amount:'1000000000000000.01'}));
  assert.throws(() => calculate({...data,months:12001}));
  assert.equal(decimal('1 234,56'),123456n);
});
test('1000 лет во всех режимах, 1001 год за пределом', () => {
  for (const mode of ['with','without','deposit']) {
    const data = {...base, mode, rate:'0', months:12000, down:'20', unit:'%', topup:true};
    const result = calculate(data);
    assert.equal(result.rows.length,12000);
    assert.equal(result.rows.at(-1).at(-1),mode === 'deposit' ? 120100000n : 0n);
    assert.throws(() => calculate({...data,months:12001}),/12 000/);
  }
  // At 1200% annually with monthly reinvestment, the balance doubles monthly.
  const deposit = calculate({...base,months:12000,rate:'1200',reinvest:true});
  assert.equal(deposit.main,100000n * 2n ** 12000n);
});
