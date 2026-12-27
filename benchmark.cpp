#include <algorithm>
#include <chrono>
#include <fstream>
#include <iostream>
#include <numeric>
#include <random>
#include <string>
#include <vector>

volatile double sink;  // stops the compiler removing the work

template <class F>
double medianMs(F work) {
    work();  // warm-up
    std::vector<double> t;
    for (int i = 0; i < 7; ++i) {
        auto start = std::chrono::steady_clock::now();
        work();
        std::chrono::duration<double, std::milli> d = std::chrono::steady_clock::now() - start;
        t.push_back(d.count());
    }
    std::sort(t.begin(), t.end());
    return t[t.size() / 2];
}

int main(int argc, char** argv) {
    std::string label = argc > 1 ? argv[1] : "local run";
    if (label.empty() || label.size() > 60 || label.find_first_of("\"\\") != std::string::npos) {
        std::cerr << "Label: 1-60 characters, no quotes or backslashes\n";
        return 1;
    }
    std::mt19937 rng(42);
    std::vector<int> data(500000);
    for (int& x : data) x = static_cast<int>(rng() % 1000000);

    double sortMs = medianMs([&] { auto copy = data; std::sort(copy.begin(), copy.end()); sink = copy[0]; });
    double sumMs = medianMs([&] { sink = std::accumulate(data.begin(), data.end(), 0.0); });

    const int n = 512, block = 64;
    std::vector<double> a(n * n, 1.5), b(n * n, 2.0), c(n * n);

    double ijkMs = medianMs([&] {  // walks down columns of b: poor locality
        for (int i = 0; i < n; ++i)
            for (int j = 0; j < n; ++j) {
                double s = 0;
                for (int k = 0; k < n; ++k) s += a[i * n + k] * b[k * n + j];
                c[i * n + j] = s;
            }
        sink = c[n];
    });

    double ikjMs = medianMs([&] {  // reads b row by row
        std::fill(c.begin(), c.end(), 0.0);
        for (int i = 0; i < n; ++i)
            for (int k = 0; k < n; ++k)
                for (int j = 0; j < n; ++j) c[i * n + j] += a[i * n + k] * b[k * n + j];
        sink = c[n];
    });

    double blockedMs = medianMs([&] {  // works on small tiles
        std::fill(c.begin(), c.end(), 0.0);
        for (int ii = 0; ii < n; ii += block)
            for (int kk = 0; kk < n; kk += block)
                for (int jj = 0; jj < n; jj += block)
                    for (int i = ii; i < std::min(ii + block, n); ++i)
                        for (int k = kk; k < std::min(kk + block, n); ++k)
                            for (int j = jj; j < std::min(jj + block, n); ++j)
                                c[i * n + j] += a[i * n + k] * b[k * n + j];
        sink = c[n];
    });

    std::ofstream out("run.json");
    out << "{\"label\":\"" << label << "\",\"results\":["
        << "{\"name\":\"sort_500k\",\"timeMs\":" << sortMs << "},"
        << "{\"name\":\"sum_500k\",\"timeMs\":" << sumMs << "},"
        << "{\"name\":\"matmul_ijk_512\",\"timeMs\":" << ijkMs << "},"
        << "{\"name\":\"matmul_ikj_512\",\"timeMs\":" << ikjMs << "},"
        << "{\"name\":\"matmul_blocked_512\",\"timeMs\":" << blockedMs << "}]}\n";
    if (!out) { std::cerr << "Could not write run.json\n"; return 1; }
    std::cout << "Wrote run.json\n";
}
