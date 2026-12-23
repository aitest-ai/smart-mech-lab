gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC elder.c -o elder.so -lm && python3 elder.py 2>&1 | grep -v "curls\|touch"
