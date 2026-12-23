gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC grandpa.c -o grandpa.so -lm && python3 grandpa.py 2>&1
