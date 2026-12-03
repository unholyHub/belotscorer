/* Белот – чиста логика за точкуване (без DOM). Работи в браузъра и в Node. */
(function (root) {
  'use strict';

  // cards = точки от картите заедно с последното 10; up = от коя последна цифра се закръгля нагоре
  var CONTRACTS = {
    clubs:    { label: 'Спатия',     short: '♣',  cards: 162, factor: 1, up: 6, belots: 1, announces: true },
    diamonds: { label: 'Каро',       short: '♦',  cards: 162, factor: 1, up: 6, belots: 1, announces: true },
    hearts:   { label: 'Купа',       short: '♥',  cards: 162, factor: 1, up: 6, belots: 1, announces: true },
    spades:   { label: 'Пика',       short: '♠',  cards: 162, factor: 1, up: 6, belots: 1, announces: true },
    nt:       { label: 'Без коз',    short: 'БК', cards: 130, factor: 2, up: 5, belots: 0, announces: false },
    at:       { label: 'Всичко коз', short: 'ВК', cards: 258, factor: 1, up: 4, belots: 4, announces: true }
  };

  // max = колко пъти най-много може да се обяви в едно раздаване
  var ANNOUNCES = [
    { id: 'terca',  label: 'Терца',      points: 20,  group: 'seq',   max: 4 },
    { id: 'kvarta', label: 'Кварта',     points: 50,  group: 'seq',   max: 4 },
    { id: 'kvinta', label: 'Квинта',     points: 100, group: 'seq',   max: 4 },
    { id: 'kare',   label: 'Каре 10 Q K A', points: 100, group: 'kare', max: 4 },
    { id: 'kare9',  label: 'Каре 9',     points: 150, group: 'kare',  max: 1 },
    { id: 'kareJ',  label: 'Каре J',     points: 200, group: 'kare',  max: 1 },
    { id: 'belot',  label: 'Белот',      points: 20,  group: 'belot', max: 4 }
  ];

  var CAPO_BONUS = 90;
  var MULT = [1, 2, 4];

  function other(team) { return team === 0 ? 1 : 0; }

  function announceMax(def, contractId) {
    var c = CONTRACTS[contractId];
    if (!c || !c.announces) return 0;
    return def.id === 'belot' ? c.belots : def.max;
  }

  function announcePoints(counts, contractId) {
    return ANNOUNCES.reduce(function (sum, def) {
      var n = Math.min((counts && counts[def.id]) || 0, announceMax(def, contractId));
      return sum + n * def.points;
    }, 0);
  }

  function roundPoints(points, up) {
    return Math.floor(points / 10) + (points % 10 >= up ? 1 : 0);
  }

  // Закръгляне на двата отбора. Ако и двата са точно на границата, нагоре отива само по-слабият.
  function roundPair(a, b, up) {
    var r = [roundPoints(a, up), roundPoints(b, up)];
    if (a % 10 === up && b % 10 === up && a !== b) {
      var stronger = a > b ? 0 : 1;
      r[stronger] -= 1;
    }
    return r;
  }

  /* Суровите точки на двата отбора (карти + анонси + капо). */
  function rawTotals(deal, rules) {
    var c = CONTRACTS[deal.contract];
    // на без коз някои удвояват и капото: 44 вместо 35
    var capoBonus = CAPO_BONUS * (rules && rules.ntCapoDouble && deal.contract === 'nt' ? 2 : 1);
    var cards;
    if (deal.capo === 0 || deal.capo === 1) {
      cards = deal.capo === 0 ? [c.cards, 0] : [0, c.cards];
    } else {
      cards = [deal.cardPoints, c.cards - deal.cardPoints]; // cardPoints = на отбор 0
    }
    return [0, 1].map(function (t) {
      var ann = announcePoints(deal.announces && deal.announces[t], deal.contract);
      var capo = deal.capo === t ? capoBonus : 0;
      return {
        cards: cards[t] * c.factor,
        announces: ann,
        capo: capo,
        total: cards[t] * c.factor + ann + capo
      };
    });
  }

  /*
   * deal: { type:'normal', contract, declarer:0|1, double:0|1|2, cardPoints, capo:null|0|1, announces:[{},{}] }
   *       { type:'manual', score:[a,b] }   { type:'pass' }
   * hanging: натрупани висящи точки преди раздаването
   */
  function scoreDeal(deal, hanging, rules) {
    hanging = hanging || 0;
    if (deal.type === 'pass') {
      return { score: [0, 0], hanging: hanging, outcome: 'pass', collected: 0, raw: null };
    }
    if (deal.type === 'manual') {
      return { score: deal.score.slice(), hanging: hanging, outcome: 'manual', collected: 0, raw: null };
    }

    var c = CONTRACTS[deal.contract];
    var raw = rawTotals(deal, rules);
    var d = deal.declarer, o = other(d);
    var mult = MULT[deal.double || 0];
    var td = raw[d].total, to = raw[o].total;
    var score = [0, 0];
    var outcome, collected = 0;

    if (td === to) {
      outcome = 'hanging';
      if (mult === 1) {
        // Противникът записва своите, точките на заявилия остават висящи.
        score[o] = Math.floor(to / 10) + (to % 10 > c.up ? 1 : 0);
        hanging += roundPoints(td, c.up);
      } else {
        hanging += roundPoints((td + to) * mult, c.up);
      }
    } else {
      var winner = td > to ? d : o;
      outcome = winner === d ? 'made' : 'inside';
      if (mult > 1 || outcome === 'inside') {
        score[winner] = roundPoints((td + to) * mult, c.up);
      } else {
        score = roundPair(raw[0].total, raw[1].total, c.up);
      }
      collected = hanging;
      score[winner] += hanging;
      hanging = 0;
    }

    return { score: score, hanging: hanging, outcome: outcome, collected: collected, raw: raw };
  }

  /* Преизчислява цялата игра от списъка с раздавания (така редакцията е безопасна). */
  function replay(deals, settings) {
    var target = (settings && settings.target) || 151;
    var capoBlocks = !settings || settings.capoNoExit !== false;
    var totals = [0, 0], hanging = 0, rows = [], winner = null, waiting = null;

    deals.forEach(function (deal) {
      var r = scoreDeal(deal, hanging, settings);
      hanging = r.hanging;
      totals[0] += r.score[0];
      totals[1] += r.score[1];
      r.totals = totals.slice();
      rows.push(r);

      if (deal.type === 'pass') return;
      winner = null;
      waiting = null;
      if (totals[0] >= target || totals[1] >= target) {
        if (totals[0] === totals[1]) waiting = 'tie';
        else if (capoBlocks && deal.type === 'normal' && (deal.capo === 0 || deal.capo === 1)) waiting = 'capo';
        else winner = totals[0] > totals[1] ? 0 : 1;
      }
    });

    return { totals: totals, hanging: hanging, rows: rows, winner: winner, waiting: waiting };
  }

  var api = {
    CONTRACTS: CONTRACTS, ANNOUNCES: ANNOUNCES, CAPO_BONUS: CAPO_BONUS,
    announceMax: announceMax, announcePoints: announcePoints,
    roundPoints: roundPoints, roundPair: roundPair,
    rawTotals: rawTotals, scoreDeal: scoreDeal, replay: replay
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Belot = api;
})(this);
