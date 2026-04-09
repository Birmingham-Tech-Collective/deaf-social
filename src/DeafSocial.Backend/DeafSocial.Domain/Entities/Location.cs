
using NetTopologySuite.Geometries;

namespace DeafSocial.Domain.Entities;

public class Location 
{ 
    public LocationType LocationType { get; set; } 
    public string LocationName { get; set; } = ""; 
    public string? LocationDescription { get; set; } 
    public string? PlaceId { get; set; }
    public string? OnlineUrl { get; set; } 
    public string? Postcode { get; set; } 
    public Point? Coordinates { get; set; }
}

public enum LocationType { InPerson, Online }
