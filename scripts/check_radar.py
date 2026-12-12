import h5py, glob, numpy as np, pyproj

for f in glob.glob("/tmp/itspc*.h5"):
    for sign in (-1, 1):
        maps = []
        for path in [f, f.replace("itspc", "itgat")]:
            with h5py.File(path) as a:
                lon, lat = np.meshgrid(
                    np.linspace(9.8, 12.4, 214), np.linspace(43.6, 45.7, 232)
                )
                x, y = pyproj.Proj(a["where"].attrs["projdef"].decode())(lon, lat)
                maps.append(
                    a["dataset1/data1/data"][:][
                        (220 + sign * y / 1000).astype(int),
                        (220 + x / 1000).astype(int),
                    ]
                )
        print(f, sign, np.corrcoef(np.array(maps).reshape(2, -1))[0, 1])
