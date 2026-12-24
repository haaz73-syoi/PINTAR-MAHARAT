// RAWI: simulasi sehelai kain (XPBD, langkah kecil) di atas badan yang diam.
// Kain = grid nu x nv, jarak h. Daya: graviti dan udara. Kekangan: regangan, ricih, lenturan, badan (medan jarak),
// kain dengan kain (ketebalan). Pemegang ("tangan") menggerakkan beberapa titik mengikut laluan dan masa.
// Guna: kain masuk.bin keluar.bin   (susunan fail: lihat lilit.py)
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <omp.h>
struct V { float x, y, z; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float len(V a) { return std::sqrt(dot(a, a)); }
static FILE *in;
static void rd(void *p, size_t n) { if (fread(p, 1, n, in) != n) { fprintf(stderr, "fail pendek\n"); exit(2); } }
static int ri() { int32_t v; rd(&v, 4); return v; }
static float rf() { float v; rd(&v, 4); return v; }
struct Grip { int id; float t0, t1; std::vector<float> t; std::vector<V> p; V from; bool on = false, off = false; };

int main(int c, char **a) {
  in = fopen(a[1], "rb");
  int nu = ri(), nv = ri(), frames = ri(), sub = ri(), every = ri();
  float h = rf(), thick = rf(), skin = rf(), mu = rf(), muc = rf(), cStretch = rf(), cShear = rf(), cBend = rf(), drag = rf(), damp = rf(), t0 = rf();
  int n = nu * nv;
  std::vector<V> x(n), v(n), p(n), tmp(n);
  rd(x.data(), n * 12); rd(v.data(), n * 12);
  int gx = ri(), gy = ri(), gz = ri(); V lo; rd(&lo, 12); float H = rf();
  std::vector<float> sd((size_t)gx * gy * gz); rd(sd.data(), sd.size() * 4);
  int ng = ri(); std::vector<Grip> G(ng);
  for (auto &g : G) { g.id = ri(); g.t0 = rf(); g.t1 = rf(); int k = ri(); g.t.resize(k); g.p.resize(k); rd(g.t.data(), k * 4); rd(g.p.data(), k * 12); }
  fclose(in);
  auto S = [&](int i, int j, int k) { return sd[((size_t)i * gy + j) * gz + k]; };
  auto field = [&](V q, V &g) -> float {
    float fx = (q.x - lo.x) / H - .5f, fy = (q.y - lo.y) / H - .5f, fz = (q.z - lo.z) / H - .5f;
    fx = std::min(std::max(fx, 0.f), gx - 1.01f); fy = std::min(std::max(fy, 0.f), gy - 1.01f); fz = std::min(std::max(fz, 0.f), gz - 1.01f);
    int i = fx, j = fy, k = fz; fx -= i; fy -= j; fz -= k;
    float a0 = S(i, j, k), a1 = S(i + 1, j, k), a2 = S(i, j + 1, k), a3 = S(i + 1, j + 1, k), b0 = S(i, j, k + 1), b1 = S(i + 1, j, k + 1), b2 = S(i, j + 1, k + 1), b3 = S(i + 1, j + 1, k + 1);
    float c0 = a0 + (b0 - a0) * fz, c1 = a1 + (b1 - a1) * fz, c2 = a2 + (b2 - a2) * fz, c3 = a3 + (b3 - a3) * fz;
    g.x = ((c1 - c0) * (1 - fy) + (c3 - c2) * fy); g.y = ((c2 - c0) * (1 - fx) + (c3 - c1) * fx);
    float d0 = a0 + (a1 - a0) * fx, d1 = a2 + (a3 - a2) * fx, e0 = b0 + (b1 - b0) * fx, e1 = b2 + (b3 - b2) * fx;
    g.z = (e0 + (e1 - e0) * fy) - (d0 + (d1 - d0) * fy);
    float l = len(g) + 1e-9f; g = g * (1 / l);
    float m0 = d0 + (d1 - d0) * fy, m1 = e0 + (e1 - e0) * fy; return m0 + (m1 - m0) * fz;
  };
  std::vector<float> w(n, 1.f);
  float dt = 1.f / 60 / sub;
  auto ID = [&](int i, int j) { return i * nv + j; };
  // kekangan jarak bagi grid, diwarnakan supaya boleh dikira serentak
  auto pass = [&](int di, int dj, float comp) {
    float rest = h * std::sqrt((float)(di * di + dj * dj)), al = comp / (dt * dt);
    for (int col = 0; col < 2; col++) {
#pragma omp parallel for schedule(static)
      for (int s = 0; s < (di ? nu : nu); s++) {
        // warna ikut baris u bagi kekangan yang merentas u; ikut v bagi yang selari
        if (di) { if ((s / di) % 2 != col || s + di >= nu) continue;
          for (int j = std::max(0, -dj); j < nv - std::max(0, dj); j++) {
            int A = ID(s, j), B = ID(s + di, j + dj); float wa = w[A], wb = w[B]; if (wa + wb == 0) continue;
            V d = p[B] - p[A]; float l = len(d) + 1e-9f; float q = (l - rest) / (l * (wa + wb + al)); p[A] = p[A] + d * (wa * q); p[B] = p[B] - d * (wb * q); }
        } else for (int j = 0; j + dj < nv; j++) { if ((j / dj) % 2 != col) continue;
            int A = ID(s, j), B = ID(s, j + dj); float wa = w[A], wb = w[B]; if (wa + wb == 0) continue;
            V d = p[B] - p[A]; float l = len(d) + 1e-9f; float q = (l - rest) / (l * (wa + wb + al)); p[A] = p[A] + d * (wa * q); p[B] = p[B] - d * (wb * q); }
      }
    }
  };
  // jiran kain dengan kain
  std::vector<int> cell(n), head, order(n); std::vector<std::vector<int>> pr(omp_get_max_threads());
  std::vector<int> adjS(n + 1), adj; float reach = thick * 2.2f;
  auto neighbours = [&]() {
    const int HS = 1 << 18; head.assign(HS + 1, 0); float cs = reach;
    auto key = [&](int i, int j, int k) { return (uint32_t)((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) & (HS - 1); };
#pragma omp parallel for
    for (int i = 0; i < n; i++) cell[i] = key(std::floor(x[i].x / cs), std::floor(x[i].y / cs), std::floor(x[i].z / cs));
    for (int i = 0; i < n; i++) head[cell[i] + 1]++;
    for (int i = 0; i < HS; i++) head[i + 1] += head[i];
    std::vector<int> at(head.begin(), head.end() - 1);
    for (int i = 0; i < n; i++) order[at[cell[i]]++] = i;
    std::vector<std::vector<int>> loc(omp_get_max_threads()); std::vector<int> cnt(n);
    int skip = (int)std::ceil(thick / h) + 1;
#pragma omp parallel
    { auto &L = loc[omp_get_thread_num()]; L.clear();
#pragma omp for schedule(static)
      for (int i = 0; i < n; i++) { int n0 = L.size(); int ci = std::floor(x[i].x / cs), cj = std::floor(x[i].y / cs), ck = std::floor(x[i].z / cs); int iu = i / nv, iv = i % nv; uint32_t seen[27]; int ns = 0;
        for (int d = 0; d < 27; d++) { uint32_t k = key(ci + d % 3 - 1, cj + d / 3 % 3 - 1, ck + d / 9 - 1); bool dup = false; for (int s = 0; s < ns; s++) dup |= seen[s] == k; if (dup) continue; seen[ns++] = k;
          for (int q = head[k]; q < head[k + 1]; q++) { int o = order[q]; if (o == i) continue; if (std::abs(o / nv - iu) <= skip && std::abs(o % nv - iv) <= skip) continue;
            V e = x[o] - x[i]; if (dot(e, e) < reach * reach) L.push_back(o); } }
        cnt[i] = (int)L.size() - n0; } }
    adjS[0] = 0; for (int i = 0; i < n; i++) adjS[i + 1] = adjS[i] + cnt[i];
    adj.clear(); for (auto &L : loc) adj.insert(adj.end(), L.begin(), L.end());
  };
  FILE *o = fopen(a[2], "wb"); float T = t0; int kept = 0;
  auto dump = [&]() { fwrite(x.data(), 12, n, o); kept++; };
  float vmax = 0.45f * thick / dt;  // tiada titik bergerak melebihi separuh tebal kain setiap langkah
  double tw = omp_get_wtime();
  for (int f = 0; f < frames; f++) {
    float mv = 0;
    for (int s = 0; s < sub; s++) {
      if (s % 4 == 0) neighbours();
      T += dt;
      for (auto &g : G) {
        if (!g.on && T >= g.t0) { g.on = true; g.from = x[g.id]; w[g.id] = 0; }
        if (g.on && !g.off && T >= g.t1) { g.off = true; w[g.id] = 1; v[g.id] = {0, 0, 0}; }
        if (g.on && !g.off) { V A = g.from; float ta = g.t0; V q = g.p.back();
          for (size_t k = 0; k < g.t.size(); k++) { if (T < g.t[k]) { float e = (T - ta) / (g.t[k] - ta); e = e * e * (3 - 2 * e); q = A + (g.p[k] - A) * e; break; } A = g.p[k]; ta = g.t[k]; }
          p[g.id] = q; }
      }
#pragma omp parallel for schedule(static)
      for (int i = 0; i < n; i++) { if (w[i] == 0) continue;
        // udara: menahan gerakan yang menolak muka kain
        int iu = i / nv, iv = i % nv; V du = x[ID(std::min(iu + 1, nu - 1), iv)] - x[ID(std::max(iu - 1, 0), iv)], dv = x[ID(iu, std::min(iv + 1, nv - 1))] - x[ID(iu, std::max(iv - 1, 0))];
        V nn = {du.y * dv.z - du.z * dv.y, du.z * dv.x - du.x * dv.z, du.x * dv.y - du.y * dv.x}; float l = len(nn) + 1e-12f; nn = nn * (1 / l);
        V u = v[i]; float vn = dot(u, nn); u = u - nn * (vn * std::min(1.f, drag * (0.4f + std::fabs(vn)) * dt)); u = u * (1 - damp * dt); u.z -= 9.81f * dt;
        float sp = len(u); if (sp > vmax) u = u * (vmax / sp); p[i] = x[i] + u * dt; }
      pass(1, 0, cStretch); pass(0, 1, cStretch); pass(1, 1, cShear); pass(1, -1, cShear); pass(2, 0, cBend); pass(0, 2, cBend);
      // kain dengan kain
#pragma omp parallel for schedule(static)
      for (int i = 0; i < n; i++) { V c0 = {0, 0, 0}; int m = 0; if (w[i] > 0) for (int k = adjS[i]; k < adjS[i + 1]; k++) { int j = adj[k]; V d = p[i] - p[j]; float l2 = dot(d, d); if (l2 >= thick * thick || l2 < 1e-14f) continue; float l = std::sqrt(l2);
            float push = (thick - l) * (w[j] > 0 ? .5f : 1.f); V nn = d * (1 / l); V rel = (p[i] - x[i]) - (p[j] - x[j]); V tn = rel - nn * dot(rel, nn); float tl = len(tn) + 1e-12f; float fr = std::min(muc * push * 2, tl) * .5f;
            c0 = c0 + nn * push - tn * (fr / tl); m++; }
        tmp[i] = m ? c0 * (1.f / std::max(1.f, m * .45f)) : V{0, 0, 0}; }
#pragma omp parallel for schedule(static) reduction(max : mv)
      for (int i = 0; i < n; i++) { if (w[i] > 0) { p[i] = p[i] + tmp[i];
          V g; float d = field(p[i], g) - skin; if (d < 0) { p[i] = p[i] - g * d; V mvd = p[i] - x[i]; V tn = mvd - g * dot(mvd, g); float tl = len(tn) + 1e-12f; float fr = std::min(mu * -d + mu * 9.81f * dt * dt, tl); p[i] = p[i] - tn * (fr / tl); } }
        v[i] = (p[i] - x[i]) * (1 / dt); x[i] = p[i]; mv = std::max(mv, len(v[i])); }
    }
    if ((f + 1) % every == 0 || f == frames - 1) dump();
    if ((f + 1) % 60 == 0) { double ke = 0; for (auto &q : v) ke += dot(q, q); printf("  t=%.2f  laju purata %.3f  maks %.2f  pasangan %zu  (%.0fs)\n", T, std::sqrt(ke / n), mv, adj.size(), omp_get_wtime() - tw); fflush(stdout); }
  }
  fwrite(v.data(), 12, n, o); fclose(o); printf("bingkai %d\n", kept);
}
