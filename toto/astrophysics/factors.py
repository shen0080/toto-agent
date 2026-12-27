"""Measurable sky and season factors at the TOTO draw (18:30, Singapore).

FACTORS[name] -> list of columns; each row is one draw. Angles become (cos, sin)
so that 359 and 1 degree count as close. All can be computed for a future draw.
Needs: pip install ephem==4.2.1 numpy
"""
import datetime as dt
import math
import ephem
import numpy as np

GM = dict(Sun=1.32712440e20, Moon=4.9028e12, Mercury=2.2032e13, Venus=3.24859e14, Mars=4.28284e13,
          Jupiter=1.26687e17, Saturn=3.79312e16, Uranus=5.79394e15, Neptune=6.83653e15)   # m^3/s^2
PLANETS = ('Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune')
AU, EARTH_R = 1.495978707e11, 6.378e6
circle = lambda a: [math.cos(a), math.sin(a)]


def sky(d):
    o = ephem.Observer()
    o.lat, o.lon, o.elevation, o.pressure = '1.2903', '103.8519', 15, 0
    o.date = dt.datetime(d.year, d.month, d.day, 10, 30)              # 18:30 Singapore = 10:30 UTC
    b = {n: getattr(ephem, n)(o) for n in GM}
    g = {n: getattr(ephem, n)(o.date, epoch=o.date) for n in GM}      # seen from Earth's centre
    lon = {n: float(ephem.Ecliptic(g[n], epoch=o.date).lon) for n in GM}
    lat = {n: float(ephem.Ecliptic(g[n], epoch=o.date).lat) for n in GM}
    # upward tidal pull at Singapore from the Moon and the Sun, in millionths of a m/s^2
    tide = sum(GM[n]*EARTH_R/(g[n].earth_distance*AU)**3*(3*math.sin(b[n].alt)**2-1) for n in ('Moon', 'Sun'))*1e6
    # summed gravity of the planets on Earth, as an arrow in the plane of the solar system
    pull = sum(GM[n]/(g[n].earth_distance*AU)**2*math.cos(lat[n])*np.exp(1j*lon[n]) for n in PLANETS)
    return dict(
        season=circle(lon['Sun']),                                    # also fixes which stars are overhead at 18:30
        moon_phase=circle(lon['Moon']-lon['Sun']),
        moon_direction=[math.cos(b['Moon'].alt)*math.sin(b['Moon'].az), math.cos(b['Moon'].alt)*math.cos(b['Moon'].az), math.sin(b['Moon'].alt)],
        moon_distance=[g['Moon'].earth_distance*AU/1e6],
        tidal_force=[tide],
        planet_pull_direction=circle(float(np.angle(pull))),
        planet_pull_strength=[abs(pull)*1e9],
    )


def table(days):
    rows = [sky(d) for d in days]
    return {k: np.array([r[k] for r in rows]) for k in rows[0]}
