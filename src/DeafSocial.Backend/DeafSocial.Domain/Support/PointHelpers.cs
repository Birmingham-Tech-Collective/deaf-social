using NetTopologySuite.Geometries;

namespace DeafSocial.Domain.Support;

public static class PointHelpers
{
    public static Point CreatePoint(double x, double y) 
        => new(new Coordinate(x, y)) { SRID = 4326 };
}
